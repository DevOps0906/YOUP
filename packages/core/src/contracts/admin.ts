import { z } from 'zod';
import { IsoDate, IsoDateTime, Uuid } from './common';

/** GET /api/admin/overview — 기관 현황 (집계만, 5명 미만은 null) */
export const AdminOverviewResponse = z.object({
  orgId: Uuid,
  today: IsoDate,
  checkinsToday: z.number().int(),
  weeklyParticipants: z.array(z.object({ week: IsoDate, participants: z.number().int().nullable() })),
  stageCheckins: z.array(z.object({ stage: z.number().int(), checkins: z.number().int().nullable() })),
  pendingProposals: z.number().int(),
  pendingHolds: z.number().int(),
});
export type AdminOverviewResponse = z.infer<typeof AdminOverviewResponse>;

/**
 * GET /api/admin/live (SSE) `event: change`의 data · Supabase Realtime 변환 결과도 같은 모양.
 * 개인 정보 없음: 기관 · 지표 · 집계 값만. value가 null이면 "바뀌었으니 다시 읽어라"는 뜻.
 */
export const AdminLiveEvent = z.object({
  orgId: Uuid,
  metric: z.string().min(1).max(64),
  day: IsoDate,
  value: z.number().int().nullable(),
});
export type AdminLiveEvent = z.infer<typeof AdminLiveEvent>;

/** GET /api/admin/holds — 보류 목록 (익명 ID만) */
export const AdminHoldsResponse = z.object({
  items: z.array(
    z.object({
      id: Uuid,
      anonId: z.string(),
      amount: z.number().int(),
      ruleCode: z.string(),
      eventTitle: z.string(),
      createdAt: IsoDateTime,
    }),
  ),
});
export type AdminHoldsResponse = z.infer<typeof AdminHoldsResponse>;

/** POST /api/admin/holds/:id */
export const DecideHoldRequest = z.object({ release: z.boolean() });

/** GET /api/admin/proposals?status=pending */
export const ProposalItem = z.object({
  id: z.number().int(),
  agentCode: z.string(),
  kind: z.string(),
  level: z.enum(['L2', 'L3']),
  title: z.string(),
  rationale: z.string(),
  impact: z.string().nullable(),
  payload: z.unknown(),
  status: z.enum(['pending', 'approved', 'rejected', 'executed', 'failed']),
  createdAt: IsoDateTime,
});
export const AdminProposalsResponse = z.object({ items: z.array(ProposalItem) });
export type AdminProposalsResponse = z.infer<typeof AdminProposalsResponse>;

/** POST /api/admin/proposals/:id */
export const DecideProposalRequest = z.object({ approve: z.boolean() });

export const OkResponse = z.object({ ok: z.literal(true) });
