import { createHmac } from 'node:crypto';
import type { AdminHoldsResponse, AdminOverviewResponse, AdminProposalsResponse } from '@youp/core/contracts';
import type { Operator } from '../auth';
import { iso, type Db } from '../db';
import { anonIdSecret } from '../env';
import { HttpError } from '../errors';

/**
 * 운영자 읽기는 집계 뷰(5명 미만 null)와 개인 정보 없는 카운터만 쓴다.
 * db는 setAuthClaims(운영자) 된 트랜잭션이어야 한다 (뷰가 auth.uid()로 기관을 거른다).
 */
export async function getOverview(db: Db, op: Operator): Promise<AdminOverviewResponse> {
  const head = await db.query<{ today: string; checkins_today: number; pending_proposals: number; pending_holds: number }>(
    `select seoul_today()::text as today,
            coalesce((select value from org_live_counters
                       where org_id = $1 and metric = 'checkins_today' and day = seoul_today()), 0) as checkins_today,
            (select count(*) from agent_proposals where org_id = $1 and status = 'pending')::int as pending_proposals,
            (select count(*) from point_holds h
               join checkins c on c.id = h.checkin_id
               join events e on e.id = c.event_id
              where e.org_id = $1 and h.status = 'held')::int as pending_holds`,
    [op.orgId],
  );
  const weekly = await db.query<{ week: string; participants: number | null }>(
    `select week::text as week, participants::int as participants from (
       select week, participants from v_org_weekly_participants where org_id = $1 order by week desc limit 8
     ) w order by week`,
    [op.orgId],
  );
  const stages = await db.query<{ stage: number; checkins: number | null }>(
    `select stage, checkins::int as checkins from v_org_stage_checkins
      where org_id = $1 and month = date_trunc('month', seoul_today())::date
      order by stage`,
    [op.orgId],
  );
  const h = head.rows[0];
  return {
    orgId: op.orgId,
    today: h?.today ?? '',
    checkinsToday: h?.checkins_today ?? 0,
    weeklyParticipants: weekly.rows.map((r) => ({ week: r.week, participants: r.participants })),
    stageCheckins: stages.rows.map((r) => ({ stage: r.stage, checkins: r.checkins })),
    pendingProposals: h?.pending_proposals ?? 0,
    pendingHolds: h?.pending_holds ?? 0,
  };
}

/** 익명 ID = HMAC-SHA256(ANON_ID_SECRET, user_id) 앞 8자. 키를 모르면 user_id로 되짚을 수 없다 */
export function anonId(userId: string, secret: string): string {
  return createHmac('sha256', secret).update(userId.toLowerCase()).digest('hex').slice(0, 8);
}

/** 보류 목록. 사용자는 익명 ID로만 구분한다 (user_id·닉네임·좌표·기기 ID는 응답에 없음) */
export async function listHolds(db: Db, op: Operator, secret: string = anonIdSecret()): Promise<AdminHoldsResponse> {
  const { rows } = await db.query<{ id: string; user_id: string; amount: number; rule_code: string; event_title: string; created_at: Date }>(
    `select h.id, h.user_id, h.amount, h.rule_code, e.title as event_title, h.created_at
       from point_holds h
       join checkins c on c.id = h.checkin_id
       join events e on e.id = c.event_id
      where e.org_id = $1 and h.status = 'held'
      order by h.created_at
      limit 100`,
    [op.orgId],
  );
  return {
    items: rows.map((r) => ({
      id: r.id,
      anonId: anonId(r.user_id, secret),
      amount: r.amount,
      ruleCode: r.rule_code,
      eventTitle: r.event_title,
      createdAt: iso(r.created_at),
    })),
  };
}

/** 기관 권한 확인·적립·감사 로그는 decide_hold()가 한다 */
/** 다른 기관의 보류는 존재 여부를 드러내지 않도록 NOT_FOUND */
export async function decideHold(db: Db, op: Operator, holdId: string, release: boolean): Promise<void> {
  const own = await db.query(
    `select 1 from point_holds h
       join checkins c on c.id = h.checkin_id
       join events e on e.id = c.event_id
      where h.id = $1 and e.org_id = $2`,
    [holdId, op.orgId],
  );
  if (own.rowCount === 0) throw new HttpError('NOT_FOUND');
  await db.query(`select decide_hold($1, $2)`, [holdId, release]);
}

type ProposalStatus = AdminProposalsResponse['items'][number]['status'];

export async function listProposals(db: Db, op: Operator, status: ProposalStatus): Promise<AdminProposalsResponse> {
  const { rows } = await db.query<{
    id: number;
    agent_code: string;
    kind: string;
    level: 'L2' | 'L3';
    title: string;
    rationale: string;
    impact: string | null;
    payload: unknown;
    status: ProposalStatus;
    created_at: Date;
  }>(
    `select id::int as id, agent_code, kind, level::text as level, title, rationale, impact, payload,
            status::text as status, created_at
       from agent_proposals
      where org_id = $1 and status = $2::proposal_status
      order by created_at desc
      limit 100`,
    [op.orgId, status],
  );
  return {
    items: rows.map((r) => ({
      id: r.id,
      agentCode: r.agent_code,
      kind: r.kind,
      level: r.level,
      title: r.title,
      rationale: r.rationale,
      impact: r.impact,
      payload: r.payload,
      status: r.status,
      createdAt: iso(r.created_at),
    })),
  };
}

/** 기관 권한·L3 admin 확인·감사 로그는 decide_proposal()이 한다 (실행은 워커 몫) */
export async function decideProposal(db: Db, op: Operator, id: number, approve: boolean): Promise<void> {
  const own = await db.query(`select 1 from agent_proposals where id = $1 and org_id = $2`, [id, op.orgId]);
  if (own.rowCount === 0) throw new HttpError('NOT_FOUND');
  await db.query(`select decide_proposal($1, $2)`, [id, approve]);
}
