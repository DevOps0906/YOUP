import type {
  AdminLadderResponse,
  ApplicationItem,
  ApplicationListResponse,
  DiaryResponse,
  NextStepCase,
  NextStepItem,
  NextStepResponse,
  TravelCostResponse,
  TravelMode,
  TravelUnavailableReason,
} from '@youp/core/contracts/journey';
import { ApplicationStatus, FeedbackChoiceValue, TravelMode as TravelModeSchema } from '@youp/core/contracts/journey';
import type { Operator } from '../auth';
import { iso, type Db } from '../db';
import { enumOr } from '../enum';
import { HttpError } from '../errors';
import { buildRuleReason } from '../recommend-rules';
import { EVENT_COLUMNS, EVENT_FROM, EVENT_OPEN, toEventSummary, type EventRow } from './events';

// =====================================================================
// 이동 비용 (명세 06) — 금액은 travel_estimates(캐시) · fare_table 값으로 코드가 정한다. LLM 없음.
// =====================================================================

const PUBLIC_TRANSIT: ReadonlySet<TravelMode> = new Set(['bus', 'subway', 'transfer']);

/** 왕복 교통비: 도보·온라인 0원, 기후동행카드가 있으면 대중교통 0원, 그 밖에는 캐시 값 */
export function roundTripFare(mode: TravelMode, cachedRoundTrip: number, hasClimateCard: boolean): number {
  if (mode === 'walk' || mode === 'online') return 0;
  if (hasClimateCard && PUBLIC_TRANSIT.has(mode)) return 0;
  return Math.max(0, cachedRoundTrip);
}

/** 이동 정보를 보여 줄 수 없는 이유. null이면 보여 줄 수 있음 */
export function travelUnavailableReason(input: {
  kind: string;
  venueId: string | null;
  neighborhoodId: string | null;
  hasEstimate: boolean;
}): TravelUnavailableReason | null {
  if (input.kind === 'online' || input.venueId === null) return 'online';
  if (input.neighborhoodId === null) return 'no_neighborhood';
  if (!input.hasEstimate) return 'no_estimate';
  return null;
}

/** 교통비 보전은 2단계부터 대상(계산식 미결정 → 안내만) */
export const SUBSIDY_FROM_STAGE = 2;

interface TravelRow extends EventRow {
  address: string | null;
  requires_application: boolean;
  venue_id: string | null;
  neighborhood_id: string | null;
  climate: boolean;
  t_mode: string | null;
  t_minutes: number | null;
  t_transfers: number | null;
  t_fare: number | null;
  t_computed_at: Date | null;
  base_fare: number | null;
  app_status: string | null;
}

export async function getTravelCost(db: Db, userId: string, eventId: string): Promise<TravelCostResponse> {
  const { rows } = await db.query<TravelRow>(
    `select ${EVENT_COLUMNS}, v.address, e.requires_application, e.venue_id,
            pr.neighborhood_id, coalesce(up.has_climate_card, false) as climate,
            te.mode::text as t_mode, te.minutes as t_minutes, te.transfers::int as t_transfers,
            te.fare_round_trip as t_fare, te.computed_at as t_computed_at,
            ft.base_fare, a.status::text as app_status
       from ${EVENT_FROM}
       left join profiles pr on pr.id = $2
       left join user_preferences up on up.user_id = pr.id
       left join travel_estimates te on te.venue_id = e.venue_id and te.neighborhood_id = pr.neighborhood_id
       left join fare_table ft on ft.mode = te.mode
       left join applications a on a.event_id = e.id and a.user_id = $2
      where e.id = $1 and e.status = 'published'`,
    [eventId, userId],
  );
  const r = rows[0];
  if (!r) throw new HttpError('NOT_FOUND');

  const hasEstimate = r.t_mode !== null && r.t_minutes !== null && r.t_fare !== null && r.t_computed_at !== null;
  const reason = travelUnavailableReason({ kind: r.kind, venueId: r.venue_id, neighborhoodId: r.neighborhood_id, hasEstimate });

  let travel: TravelCostResponse['travel'] = null;
  if (reason === null && hasEstimate) {
    const mode = enumOr(TravelModeSchema, r.t_mode, 'transfer', 'TravelMode');
    const regular = roundTripFare(mode, r.t_fare ?? 0, false);
    const fare = roundTripFare(mode, r.t_fare ?? 0, r.climate);
    travel = {
      mode,
      minutes: r.t_minutes ?? 0,
      transfers: r.t_transfers ?? 0,
      fareRoundTrip: fare,
      fareRoundTripRegular: regular,
      baseFareOneWay: r.base_fare,
      climateCardApplied: fare < regular,
      estimated: true,
      computedAt: iso(r.t_computed_at ?? new Date(0)),
    };
  }

  return {
    event: { ...toEventSummary(r), address: r.address, requiresApplication: r.requires_application },
    travel,
    unavailableReason: reason,
    hasClimateCard: r.climate,
    totalCostWon: r.cost_won + (travel?.fareRoundTrip ?? 0),
    subsidyNotice: r.stage >= SUBSIDY_FROM_STAGE && reason !== 'online',
    application: r.app_status ? { status: enumOr(ApplicationStatus, r.app_status, 'applied', 'ApplicationStatus') } : null,
  };
}

// =====================================================================
// 신청 · 취소 (명세 06)
// =====================================================================

interface ApplicationRow extends EventRow {
  event_id: string;
  status: string;
  created_at: Date;
  updated_at: Date;
  free_cancel_until: Date | null;
  event_date: string | null;
  address: string | null;
}

const APPLICATION_SELECT = `
  select a.event_id, a.status::text as status, a.created_at, a.updated_at,
         case when e.starts_at is null then null
              else ((e.starts_at at time zone 'Asia/Seoul')::date)::timestamp at time zone 'Asia/Seoul' end as free_cancel_until,
         case when e.starts_at is null then null else ((e.starts_at at time zone 'Asia/Seoul')::date)::text end as event_date,
         ${EVENT_COLUMNS}, v.address
    from applications a
    join ${EVENT_FROM} on e.id = a.event_id`;

function toApplicationItem(r: ApplicationRow): ApplicationItem {
  return {
    eventId: r.event_id,
    status: enumOr(ApplicationStatus, r.status, 'applied', 'ApplicationStatus'),
    createdAt: iso(r.created_at),
    updatedAt: iso(r.updated_at),
    freeCancelUntil: iso(r.free_cancel_until),
    eventDate: r.event_date,
    event: { ...toEventSummary(r), address: r.address },
  };
}

async function readApplication(db: Db, userId: string, eventId: string): Promise<ApplicationItem> {
  const { rows } = await db.query<ApplicationRow>(`${APPLICATION_SELECT} where a.user_id = $1 and a.event_id = $2`, [userId, eventId]);
  const r = rows[0];
  if (!r) throw new HttpError('NOT_FOUND');
  return toApplicationItem(r);
}

/** 신청. 이미 신청(또는 참여)했으면 ALREADY_APPLIED, 취소했던 것은 다시 신청된다. */
export async function applyToEvent(db: Db, userId: string, eventId: string): Promise<ApplicationItem> {
  const ev = await db.query<{ open: boolean }>(
    `select (e.status = 'published' and ${EVENT_OPEN}) as open from events e where e.id = $1`,
    [eventId],
  );
  const e = ev.rows[0];
  if (!e) throw new HttpError('NOT_FOUND');
  if (!e.open) throw new HttpError('EVENT_NOT_OPEN');

  const ins = await db.query<{ event_id: string }>(
    `insert into applications (user_id, event_id) values ($1, $2)
     on conflict (user_id, event_id) do update set status = 'applied', updated_at = now()
       where applications.status = 'cancelled'
     returning event_id`,
    [userId, eventId],
  );
  if (ins.rows.length === 0) throw new HttpError('ALREADY_APPLIED');
  await db.query(`insert into activity_log (user_id, type, event_id) values ($1, 'apply', $2)`, [userId, eventId]);
  return readApplication(db, userId, eventId);
}

/** 취소. 신청 중(applied)이 아니면 NOT_APPLIED. 불이익 없음(포인트·기록 변화 없음). */
export async function cancelApplication(db: Db, userId: string, eventId: string): Promise<ApplicationItem> {
  const up = await db.query<{ event_id: string }>(
    `update applications set status = 'cancelled', updated_at = now()
      where user_id = $1 and event_id = $2 and status = 'applied'
      returning event_id`,
    [userId, eventId],
  );
  if (up.rows.length === 0) throw new HttpError('NOT_APPLIED');
  return readApplication(db, userId, eventId);
}

export async function listApplications(db: Db, userId: string): Promise<ApplicationListResponse> {
  const { rows } = await db.query<ApplicationRow>(
    `${APPLICATION_SELECT}
      where a.user_id = $1
      order by e.starts_at asc nulls last, a.created_at desc
      limit 100`,
    [userId],
  );
  return { items: rows.map(toApplicationItem) };
}

// =====================================================================
// 다음 걸음 (명세 09) — 마지막 답 1개에 맞춰 candidate_events를 다시 고른다. 이유 문장은 코드.
// =====================================================================

export interface NextCandidate {
  id: string;
  stage: number;
  burdenScore: number | null;
  minutes: number | null;
}

export interface NextStepPlanInput<T extends NextCandidate> {
  choice: 'good' | 'so_so' | 'hard' | null;
  suggestNext: boolean;
  currentStage: number;
  lastEventStage: number | null;
  lastEventId: string | null;
  candidates: readonly T[];
}

export interface NextStepPlan<T> {
  case: NextStepCase;
  items: Array<{ role: 'main' | 'alt'; candidate: T }>;
}

const MAX_STAGE = 4;
const UNKNOWN_BURDEN = 99;

function sortByEase<T extends NextCandidate>(list: readonly T[]): T[] {
  return [...list].sort(
    (a, b) =>
      (a.burdenScore ?? UNKNOWN_BURDEN) - (b.burdenScore ?? UNKNOWN_BURDEN) ||
      (a.minutes ?? 0) - (b.minutes ?? 0) ||
      a.id.localeCompare(b.id),
  );
}

function pickByStages<T extends NextCandidate>(sorted: readonly T[], stages: readonly number[], n: number, used: Set<string>): T[] {
  const out: T[] = [];
  for (const s of stages) {
    for (const c of sorted) {
      if (out.length >= n) return out;
      if (c.stage === s && !used.has(c.id)) {
        out.push(c);
        used.add(c.id);
      }
    }
  }
  return out;
}

/** 같은 단계 → 한 칸 아래 순서 */
function sameThenLower(stage: number): number[] {
  return stage > 0 ? [stage, stage - 1] : [stage];
}

/**
 * - hard → 한 단계 낮은 후보(이미 낮아진 current_stage와 다녀온 활동 단계−1 중 낮은 쪽, 0 아래로는 없음)
 * - good 2회(suggest_next) → 같은 단계 1 + 한 칸 위 1 (단계는 올리지 않음)
 * - 그 외(good 1회 · so_so · 답 없음) → 같은 단계
 */
export function planNextStep<T extends NextCandidate>(input: NextStepPlanInput<T>): NextStepPlan<T> {
  const cur = Math.min(Math.max(input.currentStage, 0), MAX_STAGE);
  const used = new Set<string>(input.lastEventId ? [input.lastEventId] : []);
  const sorted = sortByEase(input.candidates);

  if (input.choice === 'hard') {
    const target = Math.max(0, Math.min(cur, (input.lastEventStage ?? cur) - 1));
    const stages = Array.from({ length: target + 1 }, (_, i) => target - i);
    return { case: 'easier', items: pickByStages(sorted, stages, 2, used).map((c) => ({ role: 'main' as const, candidate: c })) };
  }

  if (input.choice === 'good' && input.suggestNext) {
    const main = pickByStages(sorted, sameThenLower(cur), 1, used);
    const alt = cur < MAX_STAGE ? pickByStages(sorted, [cur + 1], 1, used) : [];
    return {
      case: 'step_up',
      items: [...main.map((c) => ({ role: 'main' as const, candidate: c })), ...alt.map((c) => ({ role: 'alt' as const, candidate: c }))],
    };
  }

  return {
    case: input.choice === null ? 'none' : 'same',
    items: pickByStages(sorted, sameThenLower(cur), 2, used).map((c) => ({ role: 'main' as const, candidate: c })),
  };
}

/** 후보 단계와 지금 단계를 비교한 이유 문장(압박 없는 말) */
export function nextStepReason(caseName: NextStepCase, stage: number, currentStage: number): string {
  if (stage > currentStage) return '한 칸 위 활동이에요. 마음이 갈 때만 골라도 돼요.';
  if (caseName === 'easier') return '지난번보다 부담이 적은 활동이에요.';
  if (stage < currentStage) return '지금보다 가벼운 활동이에요.';
  return caseName === 'step_up' ? '지금 단계 그대로예요. 익숙한 흐름으로 다녀올 수 있어요.' : '지금 단계에 맞는 활동이에요.';
}

export function nextStepCopy(
  caseName: NextStepCase,
  choice: 'good' | 'so_so' | 'hard' | null,
  hasAlt: boolean,
): { headline: string; message: string } {
  switch (caseName) {
    case 'easier':
      return { headline: '말해 줘서 고마워요', message: '다음엔 지난번보다 가벼운 활동부터 보여 드릴게요.' };
    case 'step_up':
      return {
        headline: '두 번 연속 좋았다고 남겼어요',
        message: hasAlt
          ? '익숙한 활동 하나와 한 칸 위 활동 하나를 함께 놓아 둘게요. 지금 단계에 머물러도 괜찮아요.'
          : '지금 열린 한 칸 위 활동은 없어요. 익숙한 활동을 먼저 보여 드릴게요.',
      };
    case 'same':
      return choice === 'good'
        ? { headline: '좋았다니 다행이에요', message: '비슷한 단계의 활동을 골라 봤어요.' }
        : { headline: '답해 줘서 고마워요', message: '같은 단계에서 다른 느낌의 활동을 골라 봤어요.' };
    case 'none':
      return { headline: '다음 걸음', message: '다녀온 뒤 답을 남기면 거기에 맞춰 다음 활동을 골라 드려요.' };
  }
}

interface NextCandidateRow extends EventRow {
  minutes: number | null;
  travel_mode: string | null;
}

export async function getNextStep(db: Db, userId: string): Promise<NextStepResponse> {
  const profile = await db.query<{ current_stage: number; suggest_next: boolean }>(
    `select current_stage, suggest_next from profiles where id = $1 and deleted_at is null`,
    [userId],
  );
  const me = profile.rows[0];
  if (!me) throw new HttpError('NOT_FOUND');

  const last = await db.query<{ choice: string; event_id: string; title: string; stage: number }>(
    `select f.choice::text as choice, f.event_id, e.title, e.stage
       from feedback f join events e on e.id = f.event_id
      where f.user_id = $1
      order by f.created_at desc
      limit 1`,
    [userId],
  );
  const lf = last.rows[0];
  const choice = lf ? enumOr(FeedbackChoiceValue, lf.choice, 'so_so', 'FeedbackChoice') : null;

  const cands = await db.query<NextCandidateRow>(
    `select ${EVENT_COLUMNS}, c.minutes, te.mode::text as travel_mode
       from candidate_events($1, seoul_today(), 50) c
       join ${EVENT_FROM} on e.id = c.event_id
       join profiles pr on pr.id = $1
       left join travel_estimates te on te.venue_id = e.venue_id and te.neighborhood_id = pr.neighborhood_id`,
    [userId],
  );

  const plan = planNextStep({
    choice,
    suggestNext: me.suggest_next,
    currentStage: me.current_stage,
    lastEventStage: lf?.stage ?? null,
    lastEventId: lf?.event_id ?? null,
    candidates: cands.rows.map((r) => ({ id: r.id, stage: r.stage, burdenScore: r.burden_score, minutes: r.minutes, row: r })),
  });

  const items: NextStepItem[] = plan.items.map(({ role, candidate: { row } }) => ({
    role,
    reason: nextStepReason(plan.case, row.stage, me.current_stage),
    facts: buildRuleReason({
      kind: row.kind,
      minutes: row.minutes,
      travelMode: row.travel_mode,
      costWon: row.cost_won,
      rewardPoints: row.reward_points,
    }),
    event: toEventSummary(row),
  }));
  const copy = nextStepCopy(plan.case, choice, items.some((i) => i.role === 'alt'));

  return {
    case: plan.case,
    lastChoice: choice,
    lastEvent: lf ? { id: lf.event_id, title: lf.title } : null,
    currentStage: me.current_stage,
    ...copy,
    items,
  };
}

// =====================================================================
// 문화 다이어리 (명세 09) — 본인 인증·소감·단계 기록, 월별
// =====================================================================

/** month는 검증된 'YYYY-MM' 또는 undefined(이번 달, 서울 기준) */
export async function getDiary(db: Db, userId: string, month: string | undefined): Promise<DiaryResponse> {
  const head = await db.query<{ current_stage: number; month: string }>(
    `select current_stage, coalesce($2::text, to_char(seoul_today(), 'YYYY-MM')) as month
       from profiles where id = $1 and deleted_at is null`,
    [userId, month ?? null],
  );
  const me = head.rows[0];
  if (!me) throw new HttpError('NOT_FOUND');
  const first = `${me.month}-01`;

  const stats = await db.query<{ total: number; venues: number; month_count: number }>(
    `select count(*)::int as total,
            count(distinct e.venue_id)::int as venues,
            count(*) filter (where c.local_date >= $2::date and c.local_date < ($2::date + interval '1 month'))::int as month_count
       from checkins c join events e on e.id = c.event_id
      where c.user_id = $1 and c.status = 'ok'`,
    [userId, first],
  );
  const stages = await db.query<{ stage: number; count: number }>(
    `select s.stage::int as stage, count(c.id)::int as count
       from generate_series(0, 4) s(stage)
       left join events e on e.stage = s.stage
       left join checkins c on c.event_id = e.id and c.user_id = $1 and c.status = 'ok'
      group by s.stage
      order by s.stage`,
    [userId],
  );
  const entries = await db.query<{
    checkin_id: string;
    date: string;
    event_id: string;
    title: string;
    kind: string;
    stage: number;
    venue_name: string | null;
    choice: string | null;
    comment: string | null;
    ai_summary: string | null;
    ai_tags: string[] | null;
  }>(
    `select c.id as checkin_id, c.local_date::text as date, e.id as event_id, e.title, e.kind::text as kind, e.stage,
            v.name as venue_name, f.choice::text as choice, f.comment, f.ai_summary, f.ai_tags
       from checkins c
       join events e on e.id = c.event_id
       left join venues v on v.id = e.venue_id
       left join feedback f on f.checkin_id = c.id
      where c.user_id = $1 and c.status = 'ok'
        and c.local_date >= $2::date and c.local_date < ($2::date + interval '1 month')
      order by c.local_date desc, c.created_at desc
      limit 100`,
    [userId, first],
  );
  const changes = await db.query<{ date: string; from_stage: number; to_stage: number; rule_code: string }>(
    `select ((h.created_at at time zone 'Asia/Seoul')::date)::text as date, h.from_stage, h.to_stage, h.rule_code
       from user_stage_history h
      where h.user_id = $1
        and (h.created_at at time zone 'Asia/Seoul')::date >= $2::date
        and (h.created_at at time zone 'Asia/Seoul')::date < ($2::date + interval '1 month')
      order by h.created_at desc`,
    [userId, first],
  );

  const s = stats.rows[0];
  return {
    month: me.month,
    currentStage: me.current_stage,
    stats: { totalCheckins: s?.total ?? 0, monthCheckins: s?.month_count ?? 0, venues: s?.venues ?? 0 },
    stageCounts: stages.rows.map((r) => ({ stage: r.stage, count: r.count })),
    entries: entries.rows.map((r) => ({
      checkinId: r.checkin_id,
      date: r.date,
      eventId: r.event_id,
      eventTitle: r.title,
      kind: r.kind,
      stage: r.stage,
      venueName: r.venue_name,
      choice: r.choice ? enumOr(FeedbackChoiceValue, r.choice, 'so_so', 'FeedbackChoice') : null,
      comment: r.comment,
      aiSummary: r.ai_summary,
      aiTags: r.ai_tags ?? [],
    })),
    stageChanges: changes.rows.map((r) => ({ date: r.date, fromStage: r.from_stage, toStage: r.to_stage, ruleCode: r.rule_code })),
  };
}

// =====================================================================
// 콘솔 단계·사다리 (읽기 전용) — 정의·규칙은 코드 상수, 포인트는 point_rules, 인원은 5명 미만 숨김
// =====================================================================

export const MIN_GROUP_SIZE = 5;

/** 단계 설명 초안(기관 확정 전). 바꾸려면 ‘변경 제안하기’ → L3 승인 */
export const LADDER_STAGES: ReadonlyArray<{ stage: number; label: string; description: string; ruleCode: string | null }> = [
  { stage: 0, label: '0단계', description: '집에서 온라인으로 먼저 둘러보기', ruleCode: 'stage0' },
  { stage: 1, label: '1단계', description: '혼자 가까운 곳에 잠깐 들르기 (신청 없이, 이동 선호 안에서)', ruleCode: 'stage1' },
  { stage: 2, label: '2단계', description: '정해진 시간에 적은 인원과 함께하기 (신청 · 이동이 있는 활동)', ruleCode: 'stage2' },
  { stage: 3, label: '3단계', description: '여럿이 함께하는 활동 (운영자 확인)', ruleCode: 'stage3' },
  { stage: 4, label: '4단계', description: '기관이 정의한 뒤 사용 (지금은 포인트 규칙 없음)', ruleCode: null },
];

/** submit_feedback() · candidate_events()가 따르는 규칙(0001_init.sql) */
export const LADDER_RULES: AdminLadderResponse['rules'] = [
  { code: 'hard_once', label: '‘조금 힘들었어요’ 1번', description: '추천 단계를 한 칸 낮춰요. 0단계면 그대로예요.' },
  { code: 'good_twice', label: '‘좋았어요’ 2번 연속', description: '단계는 올리지 않고, 한 칸 위 활동을 함께 보여 줘요.' },
  { code: 'so_so', label: '‘그저 그랬어요’', description: '단계를 그대로 두고 함께 제안을 멈춰요.' },
  { code: 'candidate_range', label: '추천 범위', description: '지금 단계와 한 칸 아래 활동만 추천해요. 함께 제안일 때만 한 칸 위를 더해요.' },
  { code: 'stage1_travel', label: '1단계 이동', description: '1단계 활동은 청년이 고른 이동 선호(걸어서 15분 · 버스 한 번) 안에서만 추천해요.' },
  { code: 'travel_subsidy', label: '교통비 보전', description: '2단계부터 대상이에요. 계산식은 기관 확정 후 적용해요.' },
];

export async function getLadder(db: Db, op: Operator): Promise<AdminLadderResponse> {
  const rules = await db.query<{ code: string; amount_min: number; amount_max: number; limit_note: string | null }>(
    `select code, amount_min, amount_max, limit_note from point_rules where code in ('stage0','stage1','stage2','stage3')`,
  );
  const users = await db.query<{ stage: number; users: number | null }>(
    `select s.stage::int as stage, k_anon(count(p.id))::int as users
       from generate_series(0, 4) s(stage)
       left join profiles p on p.current_stage = s.stage and p.org_id = $1 and p.deleted_at is null
      group by s.stage
      order by s.stage`,
    [op.orgId],
  );
  const ruleBy = new Map(rules.rows.map((r) => [r.code, r]));
  const usersBy = new Map(users.rows.map((r) => [r.stage, r.users]));

  return {
    stages: LADDER_STAGES.map((s) => {
      const rule = s.ruleCode ? ruleBy.get(s.ruleCode) : undefined;
      return {
        stage: s.stage,
        label: s.label,
        description: s.description,
        pointsMin: rule?.amount_min ?? null,
        pointsMax: rule?.amount_max ?? null,
        pointNote: rule?.limit_note ?? null,
        users: usersBy.get(s.stage) ?? null,
      };
    }),
    rules: LADDER_RULES,
    minGroupSize: MIN_GROUP_SIZE,
    changeGuide: '단계 정의와 규칙은 화면에서 바로 바꿀 수 없어요. ‘변경 제안하기’로 올리면 관리자(L3) 승인 뒤 반영돼요.',
  };
}
