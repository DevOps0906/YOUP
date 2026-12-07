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

/**
 * 현장 6자리 코드 (ADR 0008) = HMAC-SHA256(secret, `code:${site}:${step}`) 앞 4바이트 → 정수 → 10^6 나머지.
 * QR 토큰과 메시지 접두어가 달라 서로에게서 유도되지 않는다. 앞자리 0은 유지한다.
 */
export const SITE_CODE_LENGTH = 6;

export function siteCode(secret: Uint8Array, site: string, step: number): string {
  const n = createHmac('sha256', secret).update(`code:${site.toLowerCase()}:${step}`).digest().readUInt32BE(0) & 0x7fffffff;
  return String(n % 10 ** SITE_CODE_LENGTH).padStart(SITE_CODE_LENGTH, '0');
}

/**
 * 코드가 현재 ±1단계 중 하나와 맞으면 그 단계를, 아니면 null.
 * 세 단계를 모두 일정 시간 비교한다(맞은 위치로 시간이 달라지지 않게).
 */
export function matchSiteCode(secret: Uint8Array, site: string, code: string, nowStep: number): number | null {
  const given = Buffer.from(code.padEnd(SITE_CODE_LENGTH, ' ').slice(0, SITE_CODE_LENGTH));
  const lengthOk = code.length === SITE_CODE_LENGTH;
  let found: number | null = null;
  for (const step of [nowStep, nowStep - 1, nowStep + 1]) {
    const expected = Buffer.from(siteCode(secret, site, step));
    if (timingSafeEqual(expected, given) && lengthOk && found === null) found = step;
  }
  return found;
}

/** 키오스크 기기 키 → kiosk_devices.token_hash (sha256 hex). 원문은 저장하지 않는다 */
export function hashKioskKey(key: string): string {
  return createHash('sha256').update(key).digest('hex');
}

/** 이 단계가 끝나는(다음 단계가 시작하는) 시각 */
export function stepExpiresAt(step: number): string {
  return new Date((step + 1) * QR_STEP_SECONDS * 1000).toISOString();
}

/**
 * 키오스크 기기 키 비교 (길이에 상관없이 일정 시간 비교).
 * 임시 대체 경로: kiosk_devices(services/kiosk.ts)에 없는 키만 KIOSK_DEVICE_KEYS로 본다. 기기 등록이 끝나면 지운다.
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
