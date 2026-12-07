import type { Requester } from '../client';
import * as r from '../contracts/rewards';

/** 명세 10·12 클라이언트 (앱·콘솔: `createRewardsApi(requester)`) */
export const createRewardsApi = ({ request, download, q }: Requester) => ({
  nearbyCoupons: () => request(r.NearbyCouponsResponse, 'GET', '/api/coupons/nearby'),
  /** idempotencyKey: 같은 교환 시도의 재요청이면 같은 값(영문·숫자·`-_:.` 8~128자) */
  redeem: (body: r.RedeemRequest, idempotencyKey: string) =>
    request(r.RedeemResponse, 'POST', '/api/redeem', body, { 'idempotency-key': idempotencyKey }),
  myCoupons: () => request(r.MyCouponsResponse, 'GET', '/api/coupons/mine'),
  useCoupon: (issueId: string, body: r.UseCouponRequest) =>
    request(r.UseCouponResponse, 'POST', `/api/coupons/${encodeURIComponent(issueId)}/use`, body),
  admin: {
    points: () => request(r.AdminPointsResponse, 'GET', '/api/admin/points'),
    report: (month?: string) => request(r.AdminReportResponse, 'GET', `/api/admin/reports${q({ month })}`),
    /** ‘승인하고 기관에 제출’ — L2 승인 기록 */
    submitReport: (month: string) =>
      request(r.SubmitReportResponse, 'POST', '/api/admin/reports/submit', { month } satisfies r.SubmitReportRequest),
    audit: (query: r.AuditQueryInput = {}) =>
      request(r.AdminAuditResponse, 'GET', `/api/admin/audit${q({ page: query.page, actor: query.actor, level: query.level, q: query.q || undefined })}`),
    /** CSV(UTF-8 BOM) 파일 */
    auditCsv: (query: Omit<r.AuditQueryInput, 'page'> = {}) =>
      download(`/api/admin/audit/export${q({ actor: query.actor, level: query.level, q: query.q || undefined })}`),
  },
});

export type RewardsApi = ReturnType<typeof createRewardsApi>;
