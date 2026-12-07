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

// ---------------------------------------------------------------------
// GET /api/admin/users — 유저 관리 (기관 운영자 명단 + 청년 회원 익명 명단)
// 청년은 이름·연락처·연령대 없이 익명 ID(U-XXXX)만 — 운영자는 개인을 식별하지 못한다(AGENTS.md 4장).
// ---------------------------------------------------------------------

export const AdminOperatorRole = z.enum(['admin', 'manager', 'viewer']);
export type AdminOperatorRole = z.infer<typeof AdminOperatorRole>;

export const AdminUsersResponse = z.object({
  /** 같은 기관 운영자 (역할순 → 가입순) */
  operators: z.array(
    z.object({
      /** 운영자 표시 ID (O-XXXX) */
      tag: z.string(),
      /** 실제 로그인 계정이면 이메일, mock 계정이면 null */
      email: z.string().nullable(),
      role: AdminOperatorRole,
      joinedAt: IsoDateTime,
      isMe: z.boolean(),
    }),
  ),
  /** 기관 생활권 청년 회원 (최근 가입순, 최대 500명) */
  youth: z.array(
    z.object({
      tag: z.string(),
      joinedAt: IsoDateTime,
      stage: z.number().int().min(0).max(4),
      checkins: z.number().int(),
      lastCheckinAt: IsoDateTime.nullable(),
      status: z.enum(['active', 'deleted']),
    }),
  ),
  /** 청년 전체 수 (목록이 500명에서 잘려도 전체 수는 정확) */
  youthTotal: z.number().int(),
});
export type AdminUsersResponse = z.infer<typeof AdminUsersResponse>;
