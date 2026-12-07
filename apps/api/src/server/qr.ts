import { createHash, createHmac, timingSafeEqual } from 'node:crypto';
import { QR_STEP_SECONDS } from '@youp/core/domain';

/** 토큰 = base64url(HMAC-SHA256(qr_sites.secret, `${site}:${step}`)) 앞 12자 */
export const QR_TOKEN_LENGTH = 12;

export function qrToken(secret: Uint8Array, site: string, step: number): string {
  return createHmac('sha256', secret)
    .update(`${site.toLowerCase()}:${step}`)
    .digest('base64url')
    .slice(0, QR_TOKEN_LENGTH);
}

export type QrCheck = 'ok' | 'invalid' | 'expired';

/**
 * 토큰이 (site, step)에 맞는지 먼저 보고(변조된 step은 invalid),
 * 맞으면 step이 현재 ±1단계 안인지 본다.
 */
export function verifyQrToken(secret: Uint8Array, site: string, step: number, token: string, nowStep: number): QrCheck {
  const expected = Buffer.from(qrToken(secret, site, step));
  const given = Buffer.from(token);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return 'invalid';
  if (Math.abs(nowStep - step) > 1) return 'expired';
  return 'ok';
}

/** 이 단계가 끝나는(다음 단계가 시작하는) 시각 */
export function stepExpiresAt(step: number): string {
  return new Date((step + 1) * QR_STEP_SECONDS * 1000).toISOString();
}

/**
 * 키오스크 기기 키 비교 (길이에 상관없이 일정 시간 비교).
 * 임시 방식: 0002 마이그레이션의 kiosk_devices(기기별 토큰·스팟 묶음)가 들어오면 교체한다.
 */
export function isKioskKeyAllowed(given: string | null, allowed: readonly string[]): boolean {
  if (!given) return false;
  const g = createHash('sha256').update(given).digest();
  let ok = false;
  for (const key of allowed) {
    const k = createHash('sha256').update(key).digest();
    if (timingSafeEqual(g, k)) ok = true;
  }
  return ok;
}
