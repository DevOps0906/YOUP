import {
  AUDIT_PAGE_SIZE,
  type AdminAuditResponse,
  type AdminReportResponse,
  type AuditActorFilter,
  type AuditLevelFilter,
  type AuditRow,
  type ReportMeasure,
  type SubmitReportResponse,
} from '@youp/core/contracts/rewards';
import type { Operator } from '../auth';
import { iso, type Db } from '../db';
import { anonIdSecret } from '../env';
import { monthPointTotals, suppressComplement, userTag, type MonthPointTotals } from './rewards';

/**
 * 명세 12 — 성과 리포트 · 감사 로그.
 * 숫자는 집계 뷰(v_org_*)와 k_anon() 쿼리 결과만 쓴다(5명 미만 null). 문장은 숫자로 만든 사실 문장(LLM 없음).
 * db는 setAuthClaims(운영자) 된 트랜잭션이어야 한다.
 */

export const FIRST_PARTICIPATION_TARGET_PCT = 25;

const AFTER_REWARD_REASON = '보상이 끝나는 시점(파일럿 종료일)이 아직 정해지지 않아 계산할 수 없어요. 보상 종료 뒤 같은 기준으로 집계해요.';

function pct(num: number | null, den: number | null): number | null {
  if (num === null || den === null || den === 0) return null;
  return Math.round((1000 * num) / den) / 10;
}

export interface ReportFacts {
  month: string;
  first: { signups: number | null; within30d: number | null; ratePct: number | null };
  next: { participants: number | null; moved: number | null; ratePct: number | null };
  stages: { stage: number; participants: number | null }[];
  points: MonthPointTotals;
}

const nf = new Intl.NumberFormat('ko-KR');

/** 사실 문장 초안. 숫자가 숨겨졌으면 숨겼다고만 쓴다 (추측·평가 표현 없음) */
export function draftSentences(f: ReportFacts): string[] {
  const [y, m] = f.month.split('-');
  const label = `${Number(y)}년 ${Number(m)}월`;
  const out: string[] = [];

  if (f.first.signups !== null && f.first.within30d !== null && f.first.ratePct !== null) {
    const gap = Math.round((f.first.ratePct - FIRST_PARTICIPATION_TARGET_PCT) * 10) / 10;
    const vsTarget = gap >= 0 ? `목표 ${FIRST_PARTICIPATION_TARGET_PCT}%보다 ${gap}%p 높아요` : `목표 ${FIRST_PARTICIPATION_TARGET_PCT}%보다 ${-gap}%p 낮아요`;
    out.push(`${label} 가입자 ${nf.format(f.first.signups)}명 중 ${nf.format(f.first.within30d)}명(${f.first.ratePct}%)이 30일 안에 첫 참여를 했어요. ${vsTarget}.`);
  } else {
    out.push(`${label} 가입자의 30일 안 첫 참여는 5명 미만 칸이 있어 숫자를 숨겼어요.`);
  }

  if (f.next.participants !== null && f.next.moved !== null && f.next.ratePct !== null) {
    out.push(`이전에 참여한 적 있는 ${nf.format(f.next.participants)}명 중 ${nf.format(f.next.moved)}명(${f.next.ratePct}%)이 이번 달에 더 높은 단계 활동에 참여했어요.`);
  } else {
    out.push('다음 단계로 간 사람 수는 5명 미만이거나 비교할 이전 참여가 없어 숨겼어요.');
  }

  const shown = f.stages.filter((s): s is { stage: number; participants: number } => s.participants !== null);
  if (shown.length > 0) {
    const top = shown.reduce((a, b) => (b.participants > a.participants ? b : a));
    out.push(`가장 많은 사람이 참여한 단계는 ${top.stage}단계(${nf.format(top.participants)}명)예요.`);
  }

  if (f.points.earned !== null) {
    const who = f.points.earners !== null ? `${nf.format(f.points.earners)}명이 ` : '';
    const earned = `${nf.format(f.points.earned)}P`;
    out.push(
      f.points.redeemed !== null
        ? `${label}에 ${who}${earned}를 적립했고, 쿠폰으로 ${nf.format(f.points.redeemed)}P를 썼어요.`
        : `${label}에 ${who}${earned}를 적립했어요.`,
    );
  }

  out.push('보상 끝난 뒤 이어진 참여(측정 ③)는 보상 종료 뒤에 집계해요.');
  return out;
}

function measure(num: number | null, den: number | null, definition: string, hiddenReason: string): ReportMeasure {
  const ratePct = pct(num, den);
  return { ratePct, numerator: num, denominator: den, definition, unavailableReason: ratePct === null ? hiddenReason : null };
}

export async function getReport(db: Db, op: Operator, monthParam: string | undefined): Promise<AdminReportResponse> {
  const head = await db.query<{ month: string; org_name: string; now: Date }>(
    `select to_char(coalesce($2::date, date_trunc('month', seoul_today())::date), 'YYYY-MM') as month,
            (select name from orgs where id = $1) as org_name, now() as now`,
    [op.orgId, monthParam ? `${monthParam}-01` : null],
  );
  const h = head.rows[0];
  const month = h?.month ?? '';
  const start = `${month}-01`;

  // ① 30일 안 첫 참여 (집계 뷰, 가입 달 기준)
  const first = await db.query<{ signups: number | null; within: number | null }>(
    `select signups::int as signups, first_within_30d::int as within
       from v_org_first_participation where org_id = $1 and cohort = $2::date`,
    [op.orgId, start],
  );
  const signups = first.rows[0]?.signups ?? null;
  const within = first.rows[0]?.within ?? null;

  // ② 다음 단계: 이번 달 참여자 중 이전에 참여한 적 있는 사람 → 이번 달 최고 단계 > 이전 최고 단계
  const next = await db.query<{ participants: number | null; moved: number | null }>(
    `with m as (
       select c.user_id, max(e.stage) as max_stage
         from checkins c join events e on e.id = c.event_id join profiles p on p.id = c.user_id
        where c.status = 'ok' and p.org_id = $1 and p.deleted_at is null
          and c.local_date >= $2::date and c.local_date < ($2::date + interval '1 month')::date
        group by c.user_id
     ), prev as (
       select c.user_id, max(e.stage) as max_stage
         from checkins c join events e on e.id = c.event_id
        where c.status = 'ok' and c.local_date < $2::date and c.user_id in (select user_id from m)
        group by c.user_id
     )
     select k_anon(count(*))::int as participants,
            k_anon(count(*) filter (where m.max_stage > prev.max_stage))::int as moved
       from m join prev on prev.user_id = m.user_id`,
    [op.orgId, start],
  );
  const participants = next.rows[0]?.participants ?? null;
  const moved = next.rows[0]?.moved ?? null;

  // 참여 흐름: 그 달 가입자 → 첫 참여 → 두 번째 날 참여 → 첫 참여보다 높은 단계
  const funnel = await db.query<{ signup: number | null; first: number | null; repeat: number | null; next_stage: number | null }>(
    `with f as (
       select p.id from profiles p
        where p.org_id = $1 and p.deleted_at is null and date_trunc('month', p.created_at)::date = $2::date
     ), per as (
       select f.id, count(c.id) as n, count(distinct c.local_date) as days, max(e.stage) as max_stage,
              (array_agg(e.stage order by c.created_at))[1] as first_stage
         from f
         left join checkins c on c.user_id = f.id and c.status = 'ok'
         left join events e on e.id = c.event_id
        group by f.id
     )
     select k_anon(count(*))::int as signup,
            k_anon(count(*) filter (where n > 0))::int as first,
            k_anon(count(*) filter (where days >= 2))::int as repeat,
            k_anon(count(*) filter (where max_stage > first_stage))::int as next_stage
       from per`,
    [op.orgId, start],
  );
  const fn = funnel.rows[0];

  const stageRows = await db.query<{ stage: number; participants: number | null; checkins: number | null }>(
    `select stage::int as stage, participants::int as participants, checkins::int as checkins
       from v_org_stage_checkins where org_id = $1 and month = $2::date`,
    [op.orgId, start],
  );
  const rawStages = [0, 1, 2, 3, 4].map((stage) => {
    const r = stageRows.rows.find((s) => s.stage === stage);
    return { stage, participants: r?.participants ?? null, checkins: r?.checkins ?? null };
  });
  // 보조 숨김 (숨긴 칸이 1개면 가장 작은 칸도) — 숨긴 단계는 인증 수도 숨긴다
  const shownPeople = suppressComplement(rawStages.map((s) => s.participants));
  const stages = rawStages.map((s, i) => {
    const people = shownPeople[i] ?? null;
    return { stage: s.stage, participants: people, checkins: people === null ? null : s.checkins };
  });

  const points = await monthPointTotals(db, op.orgId, start);
  const submitted = await db.query<{ at: Date | null }>(
    `select max(at) as at from audit_log
      where org_id = $1 and action = 'report.submit' and target_type = 'report' and target_id = $2 and result = 'approved'`,
    [op.orgId, month],
  );
  const firstMeasure = measure(within, signups, '그 달 가입자 중 가입 30일 안에 QR 인증으로 첫 참여한 비율', '그 달 가입자나 첫 참여자가 5명 미만이라 숨겼어요.');
  const nextMeasure = measure(
    moved,
    participants,
    '그 달 참여자 중 이전 참여가 있는 사람 가운데, 이전 최고 단계보다 높은 단계 활동에 참여한 비율',
    '대상이 5명 미만이거나 비교할 이전 참여가 없어 숨겼어요.',
  );

  return {
    month,
    orgName: h?.org_name ?? '',
    generatedAt: iso(h?.now ?? new Date()),
    measures: {
      firstWithin30d: { ...firstMeasure, targetPct: FIRST_PARTICIPATION_TARGET_PCT },
      nextStage: nextMeasure,
      afterReward: {
        ratePct: null,
        numerator: null,
        denominator: null,
        definition: '참여 보상이 끝난 뒤에도 한 달 안에 다시 참여한 사람의 비율',
        unavailableReason: AFTER_REWARD_REASON,
      },
    },
    funnel: [
      { key: 'signup', label: '가입', users: fn?.signup ?? null },
      { key: 'first', label: '첫 참여', users: fn?.first ?? null },
      { key: 'repeat', label: '다른 날 다시 참여', users: fn?.repeat ?? null },
      { key: 'next_stage', label: '더 높은 단계 참여', users: fn?.next_stage ?? null },
    ],
    stages,
    points: { earned: points.earned, redeemed: points.redeemed },
    draft: draftSentences({
      month,
      first: { signups, within30d: within, ratePct: firstMeasure.ratePct },
      next: { participants, moved, ratePct: nextMeasure.ratePct },
      stages,
      points,
    }),
    submittedAt: iso(submitted.rows[0]?.at ?? null),
  };
}

/** ‘승인하고 기관에 제출’ — 권한·월 검증과 L2 감사 기록은 DB 함수 submit_report가 한다 */
export async function submitReport(db: Db, op: Operator, month: string): Promise<SubmitReportResponse> {
  const { rows } = await db.query<{ at: Date }>(`select submit_report($1, $2::date) as at`, [op.orgId, `${month}-01`]);
  return { month, submittedAt: iso(rows[0]?.at ?? new Date()) };
}

// ---------------------------------------------------------------------------
// 감사 로그 (읽기 전용, 기관 범위)
// ---------------------------------------------------------------------------

export interface AuditFilter {
  actor: AuditActorFilter;
  level: AuditLevelFilter;
  q?: string | undefined;
}

const AUDIT_WHERE = `org_id = $1
   and ($2::text = 'all' or actor_type::text = $2)
   and ($3::text = 'all' or level::text = $3)
   and ($4::text is null or position(lower($4) in lower(action)) > 0)`;

const AUDIT_COLUMNS = `id::int as id, at, actor_type::text as actor_type, actor_id,
   level::text as level, action, target_type, target_id, result`;

type AuditDbRow = {
  id: number;
  at: Date;
  actor_type: AuditRow['actorType'];
  actor_id: string;
  level: AuditRow['level'];
  action: string;
  target_type: string | null;
  target_id: string | null;
  result: string;
};

function auditParams(op: Operator, f: AuditFilter): unknown[] {
  return [op.orgId, f.actor, f.level, f.q ? f.q : null];
}

/**
 * 청년 ID(주체 youth · 대상 user)는 api에서 HMAC 태그 U-XXXX로 바꾼다(원장과 같은 태그).
 * 운영자·에이전트·시스템 ID는 그대로.
 */
function toAuditRow(r: AuditDbRow, secret: string): AuditRow {
  return {
    id: r.id,
    at: iso(r.at),
    actorType: r.actor_type,
    actorId: r.actor_type === 'youth' ? userTag(r.actor_id, secret) : r.actor_id,
    level: r.level,
    action: r.action,
    targetType: r.target_type,
    targetId: r.target_type === 'user' && r.target_id ? userTag(r.target_id, secret) : r.target_id,
    result: r.result,
  };
}

export async function listAudit(db: Db, op: Operator, f: AuditFilter, page: number, secret: string = anonIdSecret()): Promise<AdminAuditResponse> {
  const params = auditParams(op, f);
  const total = await db.query<{ n: number }>(`select count(*)::int as n from audit_log where ${AUDIT_WHERE}`, params);
  const { rows } = await db.query<AuditDbRow>(
    `select ${AUDIT_COLUMNS} from audit_log where ${AUDIT_WHERE}
      order by at desc, id desc limit ${AUDIT_PAGE_SIZE} offset $5`,
    [...params, (page - 1) * AUDIT_PAGE_SIZE],
  );
  return { page, pageSize: AUDIT_PAGE_SIZE, total: total.rows[0]?.n ?? 0, items: rows.map((r) => toAuditRow(r, secret)) };
}

export const AUDIT_EXPORT_LIMIT = 10_000;

export const AUDIT_CSV_HEADER = ['시각(서울)', '주체 유형', '주체', '등급', '동작', '대상 유형', '대상', '결과'];

/** CSV 내보내기. 내보낸 일도 감사 로그에 남긴다(운영자 · L0). */
export async function exportAudit(db: Db, op: Operator, f: AuditFilter, secret: string = anonIdSecret()): Promise<string> {
  const { rows } = await db.query<AuditDbRow & { at_local: string }>(
    `select ${AUDIT_COLUMNS}, to_char(at at time zone 'Asia/Seoul', 'YYYY-MM-DD HH24:MI:SS') as at_local
       from audit_log where ${AUDIT_WHERE}
      order by at desc, id desc limit ${AUDIT_EXPORT_LIMIT}`,
    auditParams(op, f),
  );
  await db.query(
    `select write_audit($1, 'operator', $2, 'L0', 'audit.export', 'audit_log', null, 'ok',
                        jsonb_build_object('rows', $3::int, 'actor', $4::text, 'level', $5::text))`,
    [op.orgId, op.userId, rows.length, f.actor, f.level],
  );
  return toCsv([
    AUDIT_CSV_HEADER,
    ...rows.map((r) => {
      const a = toAuditRow(r, secret);
      return [r.at_local, a.actorType, a.actorId, a.level, a.action, a.targetType ?? '', a.targetId ?? '', a.result];
    }),
  ]);
}

/** 앞 공백·탭·줄바꿈을 지운 뒤 첫 글자가 수식 시작(= + - @, 전각 ＝ ＋ － ＠)이면 위험한 칸 */
const FORMULA_START = /^[=+\-@\uFF1D\uFF0B\uFF0D\uFF20]/;

export function looksLikeFormula(raw: string): boolean {
  return FORMULA_START.test(raw.replace(/^[\s\u3000]+/, ''));
}

/**
 * RFC 4180 CSV + UTF-8 BOM(한글 Excel) + CRLF.
 * 수식으로 읽힐 수 있는 칸은 앞에 '를 붙인다(CSV 수식 주입 방지). 탭·CR로 시작하는 칸도 같다.
 */
export function toCsv(rows: readonly (readonly string[])[]): string {
  const cell = (raw: string) => {
    const v = looksLikeFormula(raw) || /^[\t\r]/.test(raw) ? `'${raw}` : raw;
    return /[",\r\n]/.test(v) ? `"${v.replaceAll('"', '""')}"` : v;
  };
  return `\uFEFF${rows.map((r) => r.map(cell).join(',')).join('\r\n')}\r\n`;
}
