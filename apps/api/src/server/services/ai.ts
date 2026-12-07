import { PreviewEvidence } from '@youp/core/contracts';
import {
  BurdenRubric,
  EventStatus,
  PreviewStatus,
  type AdminPreview,
  type AdminAgentsResponse,
  type AdminEventsResponse,
  type AgentRun,
  type DismissRequest,
  type RecommendWhyResponse,
  type UpdatePreviewRequest,
  type WhyFact,
} from '@youp/core/contracts/ai';
import type { Operator } from '../auth';
import { iso, type Db } from '../db';
import { enumOr } from '../enum';
import { HttpError } from '../errors';
import { buildRuleReason, formatNumber } from '../recommend-rules';
import { EVENT_COLUMNS, EVENT_FROM, toEventSummary, type EventRow } from './events';

// ---------------------------------------------------------------------------
// 추천 이유 (명세 04) — 근거 값은 모두 코드가 DB 값으로 만든 사실. LLM 문장은 reason 한 줄뿐.
// ---------------------------------------------------------------------------

const MBTI_AXIS_TEXT: Record<string, string> = {
  E: '함께할 때 기운이 나는 편',
  I: '혼자 천천히가 편한 편',
  S: '직접 해 보는 체험',
  N: '이야기가 있는 활동',
  T: '시간·비용을 먼저 보는 편',
  F: '분위기를 먼저 보는 편',
  J: '미리 정해 두는 편',
  P: '그날 기분대로 정하는 편',
};

const TRAVEL_TEXT: Record<string, string> = { walk15: '걸어서 15분 안', bus1: '버스 한 번', any: '거리 상관없음' };
const CROWD_TEXT: Record<string, string> = { ok: '사람 많아도 괜찮음', small: '10명 안쪽', quiet: '한산한 곳' };
const TALK_TEXT: Record<string, string> = { ok: '대화 괜찮음', greeting: '짧은 인사 정도', none: '말 안 해도 되는 곳' };
const MODE_TEXT: Record<string, string> = { walk: '걸어서', bus: '버스', subway: '지하철', transfer: '대중교통' };
const KIND_TEXT: Record<string, string> = {
  online: '온라인',
  exhibition: '전시',
  performance: '공연',
  class: '클래스',
  walk_mission: '걷기 미션',
  book: '책',
  volunteer: '봉사',
  civic: '시민 참여',
  job_experience: '직업 체험',
  other: '기타',
};

const won = (n: number) => (n === 0 ? '무료' : `${formatNumber(n)}원`);

interface WhyRow extends EventRow {
  today_mode: number;
  current_stage: number;
  mbti_type: string | null;
  max_travel: string | null;
  monthly_budget: number | null;
  crowd_tolerance: string | null;
  talk_tolerance: string | null;
  t_mode: string | null;
  t_minutes: number | null;
  t_fare: number | null;
  stored_reason: string | null;
}

export function modeFact(todayMode: number): string {
  return todayMode === 0 ? '방식 0 · 집에서 하는 0단계 활동만' : `방식 ${todayMode} · ${todayMode}단계 활동까지`;
}

export function mbtiFact(type: string | null): string {
  if (!type) return '아직 성향 테스트 전이에요';
  const [ei = '', , , jp = ''] = type.split('');
  return [type, MBTI_AXIS_TEXT[ei], MBTI_AXIS_TEXT[jp]].filter(Boolean).join(' · ');
}

export function surveyFact(r: Pick<WhyRow, 'max_travel' | 'monthly_budget' | 'crowd_tolerance' | 'talk_tolerance'>): string {
  const parts: string[] = [];
  if (r.max_travel && TRAVEL_TEXT[r.max_travel]) parts.push(TRAVEL_TEXT[r.max_travel]!);
  if (r.monthly_budget !== null) parts.push(r.monthly_budget === 0 ? '무료만' : `월 ${formatNumber(r.monthly_budget)}원 안`);
  if (r.crowd_tolerance && CROWD_TEXT[r.crowd_tolerance]) parts.push(CROWD_TEXT[r.crowd_tolerance]!);
  if (r.talk_tolerance && TALK_TEXT[r.talk_tolerance]) parts.push(TALK_TEXT[r.talk_tolerance]!);
  return parts.length ? parts.slice(0, 3).join(' · ') : '아직 답하지 않았어요';
}

export function habitFact(total: number, topKind: string | null, topCount: number): string {
  if (total === 0) return '최근 4주 참여 기록이 없어요';
  const top = topKind && topCount > 0 ? ` · ${KIND_TEXT[topKind] ?? topKind} ${topCount}번` : '';
  return `참여 ${total}번${top}`;
}

export function distanceFact(r: Pick<WhyRow, 'kind' | 'cost_won' | 't_mode' | 't_minutes' | 't_fare'>): string {
  const parts: string[] = [];
  if (r.kind === 'online') parts.push('온라인 · 이동 없음');
  else if (r.t_mode && r.t_minutes !== null && MODE_TEXT[r.t_mode]) {
    parts.push(`${MODE_TEXT[r.t_mode]} ${r.t_minutes}분`);
    if (r.t_fare !== null) parts.push(`왕복 교통비 ${won(r.t_fare)}`);
  } else parts.push('이동 정보 준비 중');
  parts.push(`참가비 ${won(r.cost_won)}`);
  return parts.join(' · ');
}

export async function getRecommendWhy(db: Db, userId: string, eventId: string): Promise<RecommendWhyResponse> {
  const { rows } = await db.query<WhyRow>(
    `select ${EVENT_COLUMNS},
            pr.today_mode, pr.current_stage, m.mbti_type::text as mbti_type,
            up.max_travel, up.monthly_budget, up.crowd_tolerance, up.talk_tolerance,
            te.mode::text as t_mode, te.minutes as t_minutes,
            case when coalesce(up.has_climate_card, false) and te.mode in ('bus','subway','transfer') then 0
                 else te.fare_round_trip end as t_fare,
            (select r.reason from recommendations r
              where r.user_id = pr.id and r.rec_date = seoul_today() and r.event_id = e.id
              order by r.rank limit 1) as stored_reason
       from ${EVENT_FROM}
       join profiles pr on pr.id = $2 and pr.deleted_at is null
       left join mbti_results m on m.user_id = pr.id
       left join user_preferences up on up.user_id = pr.id
       left join travel_estimates te on te.venue_id = e.venue_id and te.neighborhood_id = pr.neighborhood_id
      where e.id = $1 and e.status = 'published'`,
    [eventId, userId],
  );
  const r = rows[0];
  if (!r) throw new HttpError('NOT_FOUND');

  const habit = await db.query<{ total: number; top_kind: string | null; top_count: number }>(
    `with c as (
       select e.kind::text as kind from checkins c join events e on e.id = c.event_id
        where c.user_id = $1 and c.status = 'ok' and c.local_date > seoul_today() - 28)
     select (select count(*) from c)::int as total,
            (select kind from c group by kind order by count(*) desc, kind limit 1) as top_kind,
            coalesce((select count(*) from c group by kind order by count(*) desc, kind limit 1), 0)::int as top_count`,
    [userId],
  );
  const h = habit.rows[0] ?? { total: 0, top_kind: null, top_count: 0 };

  // 배우기 신호 (명세 04 ④): 이유 보기 열람
  await db.query(`insert into activity_log (user_id, type, event_id) values ($1, 'why_view', $2)`, [userId, eventId]);

  const facts: WhyFact[] = [
    { key: 'mode', label: '오늘의 방식', value: modeFact(r.today_mode) },
    { key: 'mbti', label: '성향', value: mbtiFact(r.mbti_type) },
    { key: 'survey', label: '생활 설문', value: surveyFact(r) },
    { key: 'habit', label: '최근 4주', value: habitFact(h.total, h.top_kind, h.top_count) },
    { key: 'distance', label: '거리·비용', value: distanceFact(r) },
  ];
  const reason =
    r.stored_reason ??
    buildRuleReason({
      kind: r.kind,
      minutes: r.t_minutes,
      travelMode: r.t_mode,
      costWon: r.cost_won,
      rewardPoints: r.reward_points,
    });

  return {
    event: toEventSummary(r),
    reason,
    reasonSource: r.stored_reason ? 'stored' : 'rules',
    facts,
    stage: { current: r.current_stage, event: r.stage },
  };
}

/**
 * ‘맞지 않아요’: activity_log(dismiss, reason) — candidate_events()가 다음 추천에서 뺀다.
 * 오늘 저장된 추천에서도 바로 지운다(같은 행사가 /today에 남지 않게). 같은 행사를 두 번 눌러도 한 번만 남긴다.
 */
export async function dismissRecommendation(db: Db, userId: string, body: DismissRequest): Promise<void> {
  const ev = await db.query(`select 1 from events where id = $1 and status = 'published'`, [body.eventId]);
  if (ev.rowCount === 0) throw new HttpError('NOT_FOUND');
  await db.query(
    `insert into activity_log (user_id, type, event_id, meta)
     select $1, 'dismiss', $2, jsonb_build_object('reason', $3::text)
      where not exists (select 1 from activity_log where user_id = $1 and event_id = $2 and type = 'dismiss')`,
    [userId, body.eventId, body.reason],
  );
  await db.query(`delete from recommendations where user_id = $1 and rec_date = seoul_today() and event_id = $2`, [
    userId,
    body.eventId,
  ]);
}

// ---------------------------------------------------------------------------
// 콘솔 행사·미션 (명세 05·11) — 원문은 읽기 전용, 미리보기 수정은 status='edited' + 감사 로그
// ---------------------------------------------------------------------------

interface AdminEventRow extends EventRow {
  status: string;
  address: string | null;
  requires_application: boolean;
  created_by_agent: string | null;
  burden_rubric: unknown;
  s_type: string | null;
  s_url: string | null;
  s_raw: string | null;
  s_fetched: Date | null;
  p_entry: string | null;
  p_duration: string | null;
  p_crowd: string | null;
  p_talk: string | null;
  p_evidence: unknown;
  p_model: string | null;
  p_status: string | null;
  p_generated: Date | null;
  p_edited: Date | null;
}

type PreviewCols = Pick<
  AdminEventRow,
  'p_entry' | 'p_duration' | 'p_crowd' | 'p_talk' | 'p_evidence' | 'p_model' | 'p_status' | 'p_generated' | 'p_edited'
>;

function toAdminPreview(r: PreviewCols): AdminPreview | null {
  if (r.p_entry === null || r.p_duration === null || r.p_crowd === null || r.p_talk === null || r.p_generated === null) return null;
  const evidence = PreviewEvidence.safeParse(r.p_evidence);
  return {
    entry: r.p_entry,
    duration: r.p_duration,
    crowd: r.p_crowd,
    talk: r.p_talk,
    evidence: evidence.success ? evidence.data : {},
    model: r.p_model ?? '',
    status: enumOr(PreviewStatus, r.p_status, 'draft', 'PreviewStatus'),
    generatedAt: iso(r.p_generated),
    editedAt: iso(r.p_edited),
  };
}

const PREVIEW_COLS = `p.entry as p_entry, p.duration as p_duration, p.crowd as p_crowd, p.talk as p_talk,
  p.evidence as p_evidence, p.model as p_model, p.status::text as p_status,
  p.generated_at as p_generated, p.edited_at as p_edited`;

export async function listAdminEvents(db: Db, op: Operator): Promise<AdminEventsResponse> {
  const { rows } = await db.query<AdminEventRow>(
    `select ${EVENT_COLUMNS}, e.status::text as status, v.address, e.requires_application, e.created_by_agent, e.burden_rubric,
            s.source_type::text as s_type, s.url as s_url, s.raw_text as s_raw, s.fetched_at as s_fetched,
            ${PREVIEW_COLS}
       from ${EVENT_FROM}
       left join event_sources s on s.id = e.source_id
       left join event_previews p on p.event_id = e.id
      where e.org_id = $1
      order by case e.status when 'pending_approval' then 0 when 'draft' then 1 when 'published' then 2 else 3 end,
               e.starts_at asc nulls last, e.created_at desc
      limit 100`,
    [op.orgId],
  );
  const stats = await db.query<{ total: number; edited: number }>(
    `select count(*)::int as total, count(*) filter (where p.status = 'edited')::int as edited
       from event_previews p join events e on e.id = p.event_id where e.org_id = $1`,
    [op.orgId],
  );
  return {
    items: rows.map((r) => {
      const rubric = BurdenRubric.safeParse(r.burden_rubric);
      return {
        ...toEventSummary(r),
        status: enumOr(EventStatus, r.status, 'draft', 'EventStatus'),
        address: r.address,
        requiresApplication: r.requires_application,
        createdByAgent: r.created_by_agent,
        burdenRubric: rubric.success ? rubric.data : null,
        source:
          r.s_raw !== null && r.s_type !== null && r.s_fetched !== null
            ? { type: r.s_type, url: r.s_url, rawText: r.s_raw, fetchedAt: iso(r.s_fetched) }
            : null,
        preview: toAdminPreview(r),
      };
    }),
    previewStats: stats.rows[0] ?? { total: 0, edited: 0 },
  };
}

/** 운영자 수정: 4문항 글만 바꾼다(근거·원문 값은 그대로). 다른 기관 행사는 NOT_FOUND. */
export async function updateEventPreview(db: Db, op: Operator, eventId: string, body: UpdatePreviewRequest): Promise<AdminPreview> {
  const own = await db.query<{ org_id: string }>(`select org_id from events where id = $1 and org_id = $2`, [eventId, op.orgId]);
  if (own.rowCount === 0) throw new HttpError('NOT_FOUND');
  const before = await db.query<{ entry: string; duration: string; crowd: string; talk: string }>(
    `select entry, duration, crowd, talk from event_previews where event_id = $1 for update`,
    [eventId],
  );
  const prev = before.rows[0];
  if (!prev) throw new HttpError('NOT_FOUND');

  const { rows } = await db.query<PreviewCols>(
    `update event_previews p
        set entry = $2, duration = $3, crowd = $4, talk = $5,
            status = 'edited', edited_by = $6, edited_at = now()
      where p.event_id = $1
      returning ${PREVIEW_COLS}`,
    [eventId, body.entry, body.duration, body.crowd, body.talk, op.userId],
  );
  const changed = (['entry', 'duration', 'crowd', 'talk'] as const).filter((k) => prev[k] !== body[k]);
  await db.query(`select write_audit($1, 'operator', $2, 'L2', 'preview.edit', 'event', $3, 'edited', $4::jsonb)`, [
    op.orgId,
    op.userId,
    eventId,
    JSON.stringify({ fields: changed }),
  ]);
  const preview = rows[0] ? toAdminPreview(rows[0]) : null;
  if (!preview) throw new HttpError('NOT_FOUND');
  return preview;
}

// ---------------------------------------------------------------------------
// 콘솔 AI 에이전트 (명세 12) — 비용은 agent_runs.cost_won 월 합계
// ---------------------------------------------------------------------------

/** LLM_MONTHLY_BUDGET_KRW (양의 정수). 없거나 잘못되면 null */
export function monthlyBudget(raw: string | undefined = process.env.LLM_MONTHLY_BUDGET_KRW): number | null {
  if (!raw || !/^\d+$/.test(raw.trim())) return null;
  const n = Number.parseInt(raw.trim(), 10);
  return n > 0 ? n : null;
}

interface RunRow {
  id: number;
  agent_code: string;
  status: string;
  started_at: Date;
  finished_at: Date | null;
  tokens_in: number;
  tokens_out: number;
  cost_won: number;
  summary: string | null;
}

function toRun(r: RunRow): AgentRun {
  return {
    id: r.id,
    agentCode: r.agent_code,
    status: r.status === 'ok' || r.status === 'error' ? r.status : 'running',
    startedAt: iso(r.started_at),
    finishedAt: iso(r.finished_at),
    tokensIn: r.tokens_in,
    tokensOut: r.tokens_out,
    costWon: r.cost_won,
    summary: r.summary,
  };
}

const MONTH_START = `(date_trunc('month', seoul_today())::timestamp at time zone 'Asia/Seoul')`;
const RUN_COLS = `id::int as id, agent_code, status, started_at, finished_at, tokens_in, tokens_out, cost_won, summary`;

export async function getAdminAgents(db: Db, budget: number | null = monthlyBudget()): Promise<AdminAgentsResponse> {
  const agents = await db.query<{
    code: string;
    name: string;
    schedule: string;
    model_tier: string;
    permissions: Array<{ action: string; level: 'L0' | 'L1' | 'L2' | 'L3' }> | null;
    month_runs: number;
    month_cost: number;
  }>(
    `select a.code, a.name, a.schedule, a.model_tier,
            (select jsonb_agg(jsonb_build_object('action', p.action, 'level', p.level) order by p.level, p.action)
               from agent_permissions p where p.agent_code = a.code) as permissions,
            (select count(*) from agent_runs r where r.agent_code = a.code and r.started_at >= ${MONTH_START})::int as month_runs,
            (select coalesce(sum(r.cost_won), 0) from agent_runs r
              where r.agent_code = a.code and r.started_at >= ${MONTH_START})::int as month_cost
       from agents a
      order by a.code`,
  );
  const last = await db.query<RunRow>(
    `select distinct on (agent_code) ${RUN_COLS} from agent_runs order by agent_code, started_at desc, id desc`,
  );
  const recent = await db.query<RunRow>(`select ${RUN_COLS} from agent_runs order by started_at desc, id desc limit 20`);
  const head = await db.query<{ month: string }>(`select to_char(seoul_today(), 'YYYY-MM') as month`);

  const lastBy = new Map(last.rows.map((r) => [r.agent_code, toRun(r)]));
  const monthCost = agents.rows.reduce((sum, a) => sum + a.month_cost, 0);
  return {
    month: head.rows[0]?.month ?? '',
    monthCostWon: monthCost,
    budgetWon: budget,
    overBudget: budget !== null && monthCost >= budget,
    agents: agents.rows.map((a) => ({
      code: a.code,
      name: a.name,
      schedule: a.schedule,
      modelTier: a.model_tier,
      permissions: a.permissions ?? [],
      lastRun: lastBy.get(a.code) ?? null,
      monthRuns: a.month_runs,
      monthCostWon: a.month_cost,
    })),
    recentRuns: recent.rows.map(toRun),
  };
}
