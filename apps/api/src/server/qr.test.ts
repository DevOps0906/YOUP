import { describe, expect, it } from 'vitest';
import { QR_STEP_SECONDS, currentStep, formatQrPayload, parseQrPayload } from '@youp/core/domain';
import { QR_TOKEN_LENGTH, isKioskKeyAllowed, qrToken, stepExpiresAt, verifyQrToken } from './qr';

const secret = Buffer.from('0123456789abcdef0123', 'utf8');
const other = Buffer.from('fedcba9876543210fedc', 'utf8');
const site = '7f1c2a9e-3b4d-4e5f-8a6b-1c2d3e4f5a6b';
const now = 29_000_000;

describe('QR 토큰', () => {
  it('같은 입력이면 같은 12자 base64url 토큰', () => {
    const t = qrToken(secret, site, now);
    expect(t).toHaveLength(QR_TOKEN_LENGTH);
    expect(t).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(qrToken(secret, site.toUpperCase(), now)).toBe(t);
    expect(qrToken(secret, site, now + 1)).not.toBe(t);
    expect(qrToken(other, site, now)).not.toBe(t);
  });

  it('맞는 토큰 · 현재 단계 → ok', () => {
    expect(verifyQrToken(secret, site, now, qrToken(secret, site, now), now)).toBe('ok');
  });

  it('±1단계는 허용', () => {
    expect(verifyQrToken(secret, site, now - 1, qrToken(secret, site, now - 1), now)).toBe('ok');
    expect(verifyQrToken(secret, site, now + 1, qrToken(secret, site, now + 1), now)).toBe('ok');
  });

  it('±2단계는 만료', () => {
    expect(verifyQrToken(secret, site, now - 2, qrToken(secret, site, now - 2), now)).toBe('expired');
    expect(verifyQrToken(secret, site, now + 2, qrToken(secret, site, now + 2), now)).toBe('expired');
  });

  it('틀린 토큰 · 다른 비밀값 · 다른 스팟 · 바꾼 단계 → invalid', () => {
    const t = qrToken(secret, site, now);
    expect(verifyQrToken(secret, site, now, 'AAAAAAAAAAAA', now)).toBe('invalid');
    expect(verifyQrToken(secret, site, now, t.slice(0, 11), now)).toBe('invalid');
    expect(verifyQrToken(other, site, now, t, now)).toBe('invalid');
    expect(verifyQrToken(secret, '7f1c2a9e-3b4d-4e5f-8a6b-000000000000', now, t, now)).toBe('invalid');
    expect(verifyQrToken(secret, site, now - 5, t, now)).toBe('invalid');
  });

  it('현장 화면 payload를 앱이 그대로 읽는다', () => {
    const token = qrToken(secret, site, now);
    expect(parseQrPayload(formatQrPayload({ site, step: now, token }))).toEqual({ site, step: now, token });
  });

  it('만료 시각 = 다음 단계 시작', () => {
    const step = currentStep(Date.UTC(2026, 11, 7, 0, 0, 30));
    expect(stepExpiresAt(step)).toBe(new Date((step + 1) * QR_STEP_SECONDS * 1000).toISOString());
    expect(stepExpiresAt(step)).toBe('2026-12-07T00:01:00.000Z');
  });
});

describe('키오스크 키', () => {
  it('목록에 있는 키만 허용', () => {
    expect(isKioskKeyAllowed('k-1', ['k-1', 'k-2'])).toBe(true);
    expect(isKioskKeyAllowed('k-2', ['k-1', 'k-2'])).toBe(true);
    expect(isKioskKeyAllowed('k-3', ['k-1', 'k-2'])).toBe(false);
    expect(isKioskKeyAllowed(null, ['k-1'])).toBe(false);
    expect(isKioskKeyAllowed('', [''])).toBe(false);
    expect(isKioskKeyAllowed('k-1', [])).toBe(false);
  });
});
