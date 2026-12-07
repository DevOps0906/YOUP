import { describe, expect, it } from 'vitest';
import { currentStep, formatQrPayload, parseQrPayload } from './qr';

const site = '00000000-0000-0000-0000-0000000000e1';

describe('QR 내용 형식', () => {
  it('만든 내용을 그대로 읽는다', () => {
    const p = { site, step: 29_000_000, token: 'aB3_x-9z' };
    expect(parseQrPayload(formatQrPayload(p))).toEqual(p);
  });

  it('다른 형식은 null', () => {
    expect(parseQrPayload('https://example.org')).toBeNull();
    expect(parseQrPayload(`youp:c:${site}:abc:token123`)).toBeNull();
    expect(parseQrPayload(`youp:c:not-a-uuid:1:token123`)).toBeNull();
    expect(parseQrPayload(`youp:c:${site}:1:tok`)).toBeNull();
    expect(parseQrPayload(`youp:c:${site}:1:token123:extra`)).toBeNull();
  });

  it('시간 단계는 60초', () => {
    expect(currentStep(0)).toBe(0);
    expect(currentStep(59_999)).toBe(0);
    expect(currentStep(60_000)).toBe(1);
  });
});
