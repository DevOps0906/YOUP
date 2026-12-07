import type { RecommendResponse } from '@youp/core/contracts';
import type { Db } from '../db';
import { HttpError } from '../errors';
import { buildRuleReason, rankByRules } from '../recommend-rules';
import { EVENT_COLUMNS, EVENT_FROM, EVENT_OPEN, toEventSummary, type EventRow } from './events';

interface StoredRow extends EventRow {
  rank: number;
  reason: string;
  today: string;
}

interface CandidateRow extends EventRow {
  minutes: number | null;
  travel_mode: string | null;
}

/**
 * 오늘(seoul_today) 저장된 추천이 있으면 그대로(stored),
 * 없으면 candidate_events() 결과를 규칙으로 정렬(rules). 규칙 결과는 저장하지 않는다.
 */
export async function getRecommendations(db: Db, userId: string): Promise<RecommendResponse> {
  // 명세 02 수용 기준 2: 오늘의 방식(0~3)이 추천 후보 단계의 상한
  const profile = await db.query<{ current_stage: number; today: string; today_mode: number }>(
    `select current_stage, today_mode, seoul_today()::text as today from profiles where id = $1 and deleted_at is null`,
    [userId],
  );
  const me = profile.rows[0];
  if (!me) throw new HttpError('NOT_FOUND');

  const stored = await db.query<StoredRow>(
    `select r.rank, r.reason, ${EVENT_COLUMNS}
       from recommendations r join ${EVENT_FROM} on e.id = r.event_id
      where r.user_id = $1 and r.rec_date = seoul_today() and e.status = 'published' and e.stage <= $2
      order by r.rank
      limit 3`,
    [userId, me.today_mode],
  );
  if (stored.rows.length > 0) {
    return {
      date: me.today,
      source: 'stored',
      items: stored.rows.map((r) => ({ rank: r.rank, reason: r.reason, event: toEventSummary(r) })),
    };
  }

  const cands = await db.query<CandidateRow>(
    `select ${EVENT_COLUMNS}, c.minutes, te.mode::text as travel_mode
       from candidate_events($1) c
       join ${EVENT_FROM} on e.id = c.event_id
       join profiles pr on pr.id = $1
       left join travel_estimates te on te.venue_id = e.venue_id and te.neighborhood_id = pr.neighborhood_id
      where c.stage <= pr.today_mode`,
    [userId],
  );
  let rows = cands.rows;
  if (rows.length === 0) {
    // 후보가 없으면 0단계 온라인 활동 1개라도 보여 준다 (명세 04)
    const fallback = await db.query<CandidateRow>(
      `select ${EVENT_COLUMNS}, null::int as minutes, 'online' as travel_mode
         from ${EVENT_FROM}
        where e.status = 'published' and e.kind = 'online' and e.stage = 0 and ${EVENT_OPEN}
        order by e.burden_score asc nulls last, e.id
        limit 1`,
    );
    rows = fallback.rows;
  }

  const ranked = rankByRules(
    rows.map((r) => ({
      row: r,
      id: r.id,
      title: r.title,
      kind: r.kind,
      stage: r.stage,
      burdenScore: r.burden_score,
      minutes: r.minutes,
      travelMode: r.travel_mode,
      costWon: r.cost_won,
      rewardPoints: r.reward_points,
    })),
    me.current_stage,
  );

  return {
    date: me.today,
    source: 'rules',
    items: ranked.map((c, i) => ({ rank: i + 1, reason: buildRuleReason(c), event: toEventSummary(c.row) })),
  };
}
