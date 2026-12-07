import type { ErrorCode } from '@youp/core/contracts';

export const errorStatus: Record<ErrorCode, number> = {
  UNAUTHORIZED: 401,
  FORBIDDEN: 403,
  BAD_REQUEST: 400,
  NOT_FOUND: 404,
  QR_INVALID: 400,
  QR_EXPIRED: 400,
  OUT_OF_RANGE: 400,
  ALREADY_CHECKED_IN: 409,
  EVENT_NOT_OPEN: 409,
  NO_CHECKIN_TODAY: 409,
  ALREADY_ATTENDED: 409,
  ALREADY_SUBMITTED: 409,
  DAILY_CAP_REACHED: 409,
  INSUFFICIENT_POINTS: 409,
  ALREADY_APPLIED: 409,
  NOT_APPLIED: 409,
  COUPON_UNAVAILABLE: 409,
  PIN_INVALID: 400,
  PIN_LOCKED: 429,
  CODE_INVALID: 400,
  AUDIO_INVALID: 400,
  AUDIO_TOO_LONG: 413,
  CONSENT_REQUIRED: 403,
  RATE_LIMITED: 429,
  UNAVAILABLE: 503,
  INTERNAL: 500,
};

/** 의도한 오류. 응답 문구는 code로 정하고, 내부 사정은 담지 않는다. */
export class HttpError extends Error {
  constructor(
    public readonly code: ErrorCode,
    public readonly status: number = errorStatus[code],
  ) {
    super(code);
  }
}

/** 경로마다 다른 판정 (unique 위반이 무엇을 뜻하는지는 경로가 안다) */
export interface PgErrorContext {
  uniqueViolation?: ErrorCode;
}

/**
 * DB 함수가 던진 오류 → ErrorCode. 모르는 오류는 null(→ INTERNAL).
 * 0002부터 P0001은 하루 상한 전용이다. 0001만 적용된 DB와도 맞도록 P0001은 메시지도 확인한다.
 */
export function mapPgError(err: unknown, ctx: PgErrorContext = {}): ErrorCode | null {
  if (typeof err !== 'object' || err === null) return null;
  const { code, message } = err as { code?: unknown; message?: unknown };
  if (typeof code !== 'string') return null;
  const msg = typeof message === 'string' ? message : '';

  switch (code) {
    case 'P0002':
      return 'INSUFFICIENT_POINTS';
    case 'P0003':
      return 'QR_EXPIRED';
    case 'P0004':
      return 'OUT_OF_RANGE';
    case 'P0005':
      return 'NO_CHECKIN_TODAY';
    // 0002 (ADR 0008): 오류마다 SQLSTATE를 나눴다
    case 'P0006':
      return 'EVENT_NOT_OPEN';
    case 'P0007':
      return 'QR_INVALID';
    case 'P0008':
      return 'NOT_FOUND';
    case 'P0009':
      return 'COUPON_UNAVAILABLE';
    case 'P0010':
      return 'FORBIDDEN';
    case 'P0011':
      return 'CODE_INVALID';
    case '23505':
      return ctx.uniqueViolation ?? null;
    case '23503':
      return 'NOT_FOUND';
    case '22023': // 잘못된 인자 (0003: 멱등 키 길이·다른 쿠폰에 같은 키 재사용, 0 금액)
    case '22P02': // 잘못된 값 형식
    case '22007': // 잘못된 날짜 형식
    case '22008': // 날짜 범위 넘침
      return 'BAD_REQUEST';
    case 'P0001':
      return mapRaiseMessage(msg);
    default:
      return null;
  }
}

function mapRaiseMessage(msg: string): ErrorCode | null {
  if (msg === 'daily cap reached') return 'DAILY_CAP_REACHED';
  if (msg === 'event not open') return 'EVENT_NOT_OPEN';
  if (msg === 'unknown qr site') return 'QR_INVALID';
  if (msg === 'checkin not found' || msg === 'hold not found' || msg === 'proposal not pending') return 'NOT_FOUND';
  if (msg === 'not an operator of this org' || msg === 'not allowed' || msg === 'L3 needs an admin') return 'FORBIDDEN';
  return null;
}
