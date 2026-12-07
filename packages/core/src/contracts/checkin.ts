import { z } from 'zod';
import { IsoDate, IsoDateTime, Uuid } from './common';

/** POST /api/checkin — QR(사이트·시간 단계·HMAC 토큰) + 위치 + 기기 ID */
export const CheckinRequest = z.object({
  site: Uuid,
  step: z.number().int().nonnegative(),
  token: z.string().min(6).max(64),
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  deviceId: z.string().min(8).max(128),
});
export type CheckinRequest = z.infer<typeof CheckinRequest>;

export const CheckinResponse = z.object({
  checkinId: Uuid,
  status: z.enum(['ok', 'held']),
  points: z.number().int(),
  eventId: Uuid,
  eventTitle: z.string(),
});
export type CheckinResponse = z.infer<typeof CheckinResponse>;

/** GET /api/kiosk/qr-token?site= — 현장 QR 화면이 60초마다 받는 토큰 */
export const KioskQrQuery = z.object({ site: Uuid });
export const KioskQrResponse = z.object({
  site: Uuid,
  label: z.string(),
  eventTitle: z.string(),
  step: z.number().int(),
  token: z.string(),
  payload: z.string(),
  expiresAt: IsoDateTime,
});
export type KioskQrResponse = z.infer<typeof KioskQrResponse>;

/** POST /api/attendance — 출석 도장 (+50P, 하루 1회) */
export const AttendanceResponse = z.object({ attendedLast7: z.number().int(), points: z.number().int() });
export type AttendanceResponse = z.infer<typeof AttendanceResponse>;

/** GET /api/me/attendance?month=YYYY-MM */
export const AttendanceMonthQuery = z.object({ month: z.string().regex(/^\d{4}-\d{2}$/) });
export const AttendanceMonthResponse = z.object({
  month: z.string(),
  days: z.array(z.object({ date: IsoDate, eventTitle: z.string().nullable() })),
});
export type AttendanceMonthResponse = z.infer<typeof AttendanceMonthResponse>;

/** POST /api/feedback — 어땠나요? (+50P) */
export const FeedbackRequest = z.object({
  checkinId: Uuid,
  choice: z.enum(['good', 'so_so', 'hard']),
  comment: z.string().max(200).optional(),
});
export type FeedbackRequest = z.infer<typeof FeedbackRequest>;
export const FeedbackResponse = z.object({ points: z.number().int() });
export type FeedbackResponse = z.infer<typeof FeedbackResponse>;
