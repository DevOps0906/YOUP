import {
  EventKind,
  PreviewEvidence,
  type EventListResponse,
  type EventPreviewResponse,
  type EventSummary,
} from '@youp/core/contracts';
import { iso, type Db } from '../db';
import { enumOr } from '../enum';
import { HttpError } from '../errors';

/** 행사 요약 열. 일시·장소·비용·포인트는 원문 값 그대로 */
export const EVENT_COLUMNS = `
  e.id, e.title, e.kind::text as kind, e.categories, e.stage, e.burden_score,
  e.starts_at, e.ends_at, e.is_ongoing, e.cost_won, e.reward_points,
  v.name as venue_name, e.online_url`;
export const EVENT_FROM = `events e left join venues v on v.id = e.venue_id`;
/** 진행 중이거나 아직 끝나지 않은 행사 */
export const EVENT_OPEN = `(e.is_ongoing or coalesce(e.ends_at, e.starts_at) >= now())`;

export interface EventRow {
  id: string;
  title: string;
  kind: string;
  categories: string[];
  stage: number;
  burden_score: number | null;
  starts_at: Date | null;
  ends_at: Date | null;
  is_ongoing: boolean;
  cost_won: number;
  reward_points: number;
  venue_name: string | null;
  online_url: string | null;
}

export function toEventSummary(r: EventRow): EventSummary {
  return {
    id: r.id,
    title: r.title,
    kind: enumOr(EventKind, r.kind, 'other', 'EventKind'),
    categories: r.categories,
    stage: r.stage,
    burdenScore: r.burden_score,
    startsAt: iso(r.starts_at),
    endsAt: iso(r.ends_at),
    isOngoing: r.is_ongoing,
    costWon: r.cost_won,
    rewardPoints: r.reward_points,
    venueName: r.venue_name,
    onlineUrl: r.online_url,
  };
}

export async function listEvents(db: Db, stage: number | undefined): Promise<EventListResponse> {
  const { rows } = await db.query<EventRow>(
    `select ${EVENT_COLUMNS} from ${EVENT_FROM}
      where e.status = 'published' and ${EVENT_OPEN}
        and ($1::smallint is null or e.stage = $1::smallint)
      order by e.is_ongoing desc, e.starts_at asc nulls last, e.title
      limit 100`,
    [stage ?? null],
  );
  return { items: rows.map(toEventSummary) };
}

interface PreviewRow extends EventRow {
  address: string | null;
  requires_application: boolean;
  p_entry: string | null;
  p_duration: string | null;
  p_crowd: string | null;
  p_talk: string | null;
  p_evidence: unknown;
  t_mode: string | null;
  t_minutes: number | null;
  t_fare: number | null;
}

/** 원문 값 + 사람이 승인한(approved·edited) 미리보기 + 내 동네 기준 이동 */
export async function getEventPreview(db: Db, userId: string, eventId: string): Promise<EventPreviewResponse> {
  const { rows } = await db.query<PreviewRow>(
    `select ${EVENT_COLUMNS}, v.address, e.requires_application,
            p.entry as p_entry, p.duration as p_duration, p.crowd as p_crowd, p.talk as p_talk, p.evidence as p_evidence,
            te.mode::text as t_mode, te.minutes as t_minutes,
            case when coalesce(up.has_climate_card, false) and te.mode in ('bus','subway','transfer') then 0
                 else te.fare_round_trip end as t_fare
       from ${EVENT_FROM}
       left join event_previews p on p.event_id = e.id and p.status in ('approved','edited')
       left join profiles pr on pr.id = $2
       left join user_preferences up on up.user_id = pr.id
       left join travel_estimates te on te.venue_id = e.venue_id and te.neighborhood_id = pr.neighborhood_id
      where e.id = $1 and e.status = 'published'`,
    [eventId, userId],
  );
  const r = rows[0];
  if (!r) throw new HttpError('NOT_FOUND');

  const evidence = PreviewEvidence.safeParse(r.p_evidence);
  const preview =
    r.p_entry !== null && r.p_duration !== null && r.p_crowd !== null && r.p_talk !== null
      ? { entry: r.p_entry, duration: r.p_duration, crowd: r.p_crowd, talk: r.p_talk, evidence: evidence.success ? evidence.data : {} }
      : null;
  const travel =
    r.t_mode !== null && r.t_minutes !== null && r.t_fare !== null
      ? { mode: r.t_mode, minutes: r.t_minutes, fareRoundTrip: r.t_fare }
      : null;

  return {
    event: { ...toEventSummary(r), address: r.address, requiresApplication: r.requires_application },
    preview,
    travel,
  };
}
