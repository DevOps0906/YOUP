import { z } from 'zod';
import { IsoDateTime, Uuid } from './common';
import { KioskQrResponse } from './checkin';

/** 현장 6자리 코드 (QR과 같은 60초 단계, 앞자리 0 유지) */
export const SiteCode = z.string().regex(/^\d{6}$/);

/** POST /api/checkin/code — 위치 확인이 안 될 때 현장 화면의 6자리 코드로 인증 (ADR 0008). 응답은 CheckinResponse */
export const CheckinCodeRequest = z.object({
  site: Uuid,
  code: SiteCode,
  deviceId: z.string().min(8).max(128),
});
export type CheckinCodeRequest = z.infer<typeof CheckinCodeRequest>;

/** GET /api/checkin/sites?eventId= — 코드 인증에서 고르는 스팟 (id·이름만, 비밀값·좌표 없음) */
export const CheckinSitesQuery = z.object({ eventId: Uuid.optional() });
export type CheckinSitesQuery = z.infer<typeof CheckinSitesQuery>;
export const CheckinSitesResponse = z.object({
  sites: z.array(z.object({ id: Uuid, label: z.string(), eventId: Uuid, eventTitle: z.string() })),
});
export type CheckinSitesResponse = z.infer<typeof CheckinSitesResponse>;

/** GET /api/kiosk/qr-token?site= (V2) — 기존 필드 + 6자리 코드 */
export const KioskQrV2Response = KioskQrResponse.extend({ code: SiteCode });
export type KioskQrV2Response = z.infer<typeof KioskQrV2Response>;

/**
 * POST /api/attendance (V2) — 기존 필드 + 보류·상한 정보.
 * - 보류 인증이면 points 0, pendingPoints = 보류 건에 더해진 출석 포인트(확인 후 함께 적립)
 * - 하루 상한이면 points 0, capReached true
 */
export const AttendanceV2Response = z.object({
  attendedLast7: z.number().int(),
  points: z.number().int(),
  pendingPoints: z.number().int(),
  capReached: z.boolean(),
});
export type AttendanceV2Response = z.infer<typeof AttendanceV2Response>;

/** GET /api/points/holds/:id — 적립 확인 중 화면 (본인 보류만) */
export const HoldStatus = z.enum(['held', 'released', 'kept']);
export const HoldDetailResponse = z.object({
  id: Uuid,
  amount: z.number().int(),
  status: HoldStatus,
  eventTitle: z.string(),
  checkedInAt: IsoDateTime,
  createdAt: IsoDateTime,
  appealedAt: IsoDateTime.nullable(),
  decidedAt: IsoDateTime.nullable(),
});
export type HoldDetailResponse = z.infer<typeof HoldDetailResponse>;

/** POST /api/points/holds/:id/appeal — 확인 요청 (본인·확인 중·한 번만) */
export const HoldAppealResponse = z.object({ appealedAt: IsoDateTime });
export type HoldAppealResponse = z.infer<typeof HoldAppealResponse>;
