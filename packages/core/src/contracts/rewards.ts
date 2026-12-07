import { z } from 'zod';
import { IsoDate, IsoDateTime, Uuid } from './common';
import { LedgerReason } from './points';

/** 명세 10 (쿠폰 교환 · 쿠폰 패스 · 상점 PIN) · 명세 12 (콘솔 포인트·예산 · 성과 리포트 · 감사 로그) */

/** 5명 미만이면 null (화면 ‘—’) */
const KCount = z.number().int().nullable();
const Month = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/);

// ---------------------------------------------------------------------------
// 청년: 쿠폰
// ---------------------------------------------------------------------------

/** GET /api/coupons/nearby — 활성 쿠폰 + 상점. 내 최근 인증 장소와 가까운 순(좌표 없으면 이름순) */
export const NearbyCouponsResponse = z.object({
  balance: z.number().int(),
  items: z.array(
    z.object({
      couponId: Uuid,
      title: z.string(),
      discountWon: z.number().int(),
      costPoints: z.number().int(),
      validDays: z.number().int(),
      partner: z.object({ id: Uuid, name: z.string(), address: z.string().nullable() }),
      /** 최근 인증 장소에서 상점까지 직선거리(m). 어느 한쪽 좌표가 없으면 null */
      distanceM: z.number().int().nullable(),
      /** 교환에 모자란 포인트 (서버 계산, 충분하면 0) */
      shortfall: z.number().int(),
    }),
  ),
});
export type NearbyCouponsResponse = z.infer<typeof NearbyCouponsResponse>;

/** POST /api/redeem — 포인트 차감·쿠폰 번호 발급은 redeem_coupon()이 한다 */
export const RedeemRequest = z.object({ couponId: Uuid });
export type RedeemRequest = z.infer<typeof RedeemRequest>;

export const RedeemResponse = z.object({
  issueId: Uuid,
  code: z.string(),
  expiresAt: IsoDateTime,
  balance: z.number().int(),
});
export type RedeemResponse = z.infer<typeof RedeemResponse>;

export const CouponIssueStatus = z.enum(['active', 'used', 'expired']);
export type CouponIssueStatus = z.infer<typeof CouponIssueStatus>;

export const CouponIssue = z.object({
  id: Uuid,
  code: z.string(),
  title: z.string(),
  discountWon: z.number().int(),
  costPoints: z.number().int(),
  partnerName: z.string(),
  partnerAddress: z.string().nullable(),
  issuedAt: IsoDateTime,
  expiresAt: IsoDateTime,
  usedAt: IsoDateTime.nullable(),
  status: CouponIssueStatus,
});
export type CouponIssue = z.infer<typeof CouponIssue>;

/** GET /api/coupons/mine — 내 쿠폰 (최근 발급 순) */
export const MyCouponsResponse = z.object({ items: z.array(CouponIssue) });
export type MyCouponsResponse = z.infer<typeof MyCouponsResponse>;

/** POST /api/coupons/:issueId/use — 상점 직원이 PIN 4자리를 넣는다 */
export const UseCouponRequest = z.object({ pin: z.string().regex(/^\d{4}$/) });
export type UseCouponRequest = z.infer<typeof UseCouponRequest>;

export const UseCouponResponse = z.object({ usedAt: IsoDateTime });
export type UseCouponResponse = z.infer<typeof UseCouponResponse>;

// ---------------------------------------------------------------------------
// 콘솔: 포인트·예산
// ---------------------------------------------------------------------------

export const BudgetSource = z.enum(['org_fund', 'partner_share', 'esg']);
export type BudgetSource = z.infer<typeof BudgetSource>;
export const budgetSourceLabels: Record<BudgetSource, string> = {
  org_fund: '기관 사업비',
  partner_share: '상점 분담',
  esg: 'ESG 후원',
};

/** GET /api/admin/points — 개인 식별 없음(원장은 U-XXXX), 합계는 5명 미만이면 null */
export const AdminPointsResponse = z.object({
  month: IsoDate,
  rules: z.array(
    z.object({ code: z.string(), label: z.string(), amountMin: z.number().int(), amountMax: z.number().int(), limitNote: z.string().nullable() }),
  ),
  budgets: z.array(z.object({ source: BudgetSource, amountWon: z.number().int(), note: z.string().nullable() })),
  /** 이번 달 재원 합계(원) */
  budgetTotalWon: z.number().int(),
  totals: z.object({
    /** 이번 달 적립 합계(P, 양수 원장) */
    earned: KCount,
    /** 이번 달 쿠폰 사용 합계(P, 양수로 표시) */
    redeemed: KCount,
    /** 이번 달 적립에 참여한 사람 수 */
    earners: KCount,
  }),
  partners: z.array(z.object({ id: Uuid, name: z.string(), issued: KCount, used: KCount })),
  ledger: z.array(
    z.object({ id: z.number().int(), userTag: z.string(), amount: z.number().int(), reason: LedgerReason, createdAt: IsoDateTime }),
  ),
});
export type AdminPointsResponse = z.infer<typeof AdminPointsResponse>;

// ---------------------------------------------------------------------------
// 콘솔: 성과 리포트
// ---------------------------------------------------------------------------

export const ReportQuery = z.object({ month: Month.optional() });

const Measure = z.object({
  /** 비율(%) — 계산할 수 없거나 5명 미만이면 null */
  ratePct: z.number().nullable(),
  numerator: KCount,
  denominator: KCount,
  /** 측정 정의 (화면 각주) */
  definition: z.string(),
  /** null일 때 이유 */
  unavailableReason: z.string().nullable(),
});
export type ReportMeasure = z.infer<typeof Measure>;

/** GET /api/admin/reports?month=YYYY-MM — 수치는 집계 뷰·쿼리 결과만, 문장은 코드가 숫자로 만든 사실 문장 */
export const AdminReportResponse = z.object({
  month: Month,
  orgName: z.string(),
  generatedAt: IsoDateTime,
  measures: z.object({
    firstWithin30d: Measure.extend({ targetPct: z.number() }),
    nextStage: Measure,
    afterReward: Measure,
  }),
  /** 그 달 가입한 사람의 참여 흐름 */
  funnel: z.array(z.object({ key: z.enum(['signup', 'first', 'repeat', 'next_stage']), label: z.string(), users: KCount })),
  /** 단계별 참여 (그 달) */
  stages: z.array(z.object({ stage: z.number().int(), participants: KCount, checkins: KCount })),
  /** 그 달 포인트 (적립·쿠폰 사용, 5명 미만 null) */
  points: z.object({ earned: KCount, redeemed: KCount }),
  draft: z.array(z.string()),
  /** 이 달 리포트를 ‘승인하고 기관에 제출’한 마지막 시각(L2 감사 기록). 아직이면 null */
  submittedAt: IsoDateTime.nullable(),
});
export type AdminReportResponse = z.infer<typeof AdminReportResponse>;

/** POST /api/admin/reports/submit — 운영자 L2 승인 기록(감사 로그)을 남긴다. PDF는 화면 인쇄로 만든다. */
export const SubmitReportRequest = z.object({ month: Month });
export type SubmitReportRequest = z.infer<typeof SubmitReportRequest>;
export const SubmitReportResponse = z.object({ month: Month, submittedAt: IsoDateTime });
export type SubmitReportResponse = z.infer<typeof SubmitReportResponse>;

// ---------------------------------------------------------------------------
// 콘솔: 감사 로그
// ---------------------------------------------------------------------------

export const AuditActorFilter = z.enum(['all', 'operator', 'agent', 'system', 'youth']);
export type AuditActorFilter = z.infer<typeof AuditActorFilter>;
export const AuditLevelFilter = z.enum(['all', 'L0', 'L1', 'L2', 'L3']);
export type AuditLevelFilter = z.infer<typeof AuditLevelFilter>;

export const AuditQuery = z.object({
  page: z.coerce.number().int().min(1).max(10_000).default(1),
  actor: AuditActorFilter.default('all'),
  level: AuditLevelFilter.default('all'),
  /** 동작 이름 일부 (예: points) */
  q: z.string().trim().max(40).optional(),
});
/** 클라이언트가 넘기는 값 (빠진 값은 기본값) */
export interface AuditQueryInput {
  page?: number;
  actor?: AuditActorFilter;
  level?: AuditLevelFilter;
  q?: string;
}

export const AUDIT_PAGE_SIZE = 50;

export const AuditRow = z.object({
  id: z.number().int(),
  at: IsoDateTime,
  actorType: z.enum(['youth', 'operator', 'agent', 'system']),
  /** 청년은 U-XXXX로만 */
  actorId: z.string(),
  level: z.enum(['L0', 'L1', 'L2', 'L3']),
  action: z.string(),
  targetType: z.string().nullable(),
  targetId: z.string().nullable(),
  result: z.string(),
});
export type AuditRow = z.infer<typeof AuditRow>;

/** GET /api/admin/audit — 읽기 전용, 페이지 50행 (CSV: GET /api/admin/audit/export 같은 거르기) */
export const AdminAuditResponse = z.object({
  page: z.number().int(),
  pageSize: z.number().int(),
  total: z.number().int(),
  items: z.array(AuditRow),
});
export type AdminAuditResponse = z.infer<typeof AdminAuditResponse>;
