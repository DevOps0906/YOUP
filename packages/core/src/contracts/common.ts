import { z } from 'zod';

/** 8-4-4-4-12 hex. 시연 seed id(`…0000e1`)는 버전 비트가 없어 z.uuid()가 거절하므로 z.guid()를 쓴다. */
export const Uuid = z.guid();
export const IsoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
export const IsoDateTime = z.string();

/** 오류 응답 하나의 형태. code는 화면 안내 문구를 고르는 기준이다. */
export const ErrorCode = z.enum([
  'UNAUTHORIZED',
  'FORBIDDEN',
  'BAD_REQUEST',
  'NOT_FOUND',
  'QR_INVALID',
  'QR_EXPIRED',
  'OUT_OF_RANGE',
  'ALREADY_CHECKED_IN',
  'EVENT_NOT_OPEN',
  'NO_CHECKIN_TODAY',
  'ALREADY_ATTENDED',
  'ALREADY_SUBMITTED',
  'DAILY_CAP_REACHED',
  'INSUFFICIENT_POINTS',
  // 명세 03·06·09·10·12·13 (갈래 병렬 작업 전에 미리 정의)
  'ALREADY_APPLIED',
  'NOT_APPLIED',
  'COUPON_UNAVAILABLE',
  'PIN_INVALID',
  'PIN_LOCKED',
  'CODE_INVALID',
  'AUDIO_INVALID',
  'AUDIO_TOO_LONG',
  'CONSENT_REQUIRED',
  'RATE_LIMITED',
  'UNAVAILABLE',
  'INTERNAL',
]);
export type ErrorCode = z.infer<typeof ErrorCode>;

export const ApiError = z.object({
  error: z.object({ code: ErrorCode, message: z.string() }),
});
export type ApiError = z.infer<typeof ApiError>;
