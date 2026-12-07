import { z } from 'zod';
import { IsoDate, IsoDateTime, Uuid } from './common';

export const LedgerReason = z.enum([
  'signup', 'mbti_test', 'life_survey', 'status_check', 'participation', 'first_visit_bonus',
  'attendance', 'weekly_bonus', 'feedback', 'travel_subsidy', 'hold_release',
  'coupon_redeem', 'expire', 'adjust',
]);

/** GET /api/me — 첫 화면·내 정보 공통 */
export const MeResponse = z.object({
  id: Uuid,
  nickname: z.string(),
  currentStage: z.number().int(),
  balance: z.number().int(),
  checkedInToday: z.boolean(),
  attendedToday: z.boolean(),
});
export type MeResponse = z.infer<typeof MeResponse>;

/** GET /api/me/points — 잔액 + 원장 최근 50건 + 보류 */
export const PointsResponse = z.object({
  balance: z.number().int(),
  expiringIn30Days: z.number().int(),
  ledger: z.array(
    z.object({
      id: z.number().int(),
      amount: z.number().int(),
      reason: LedgerReason,
      balanceAfter: z.number().int(),
      createdAt: IsoDateTime,
      expiresOn: IsoDate.nullable(),
    }),
  ),
  holds: z.array(z.object({ id: Uuid, amount: z.number().int(), createdAt: IsoDateTime, status: z.enum(['held', 'released', 'kept']) })),
});
export type PointsResponse = z.infer<typeof PointsResponse>;
