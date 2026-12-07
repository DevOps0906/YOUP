import { createHash } from 'node:crypto';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { anonIdSecret } from './env';
import { mapPgError } from './errors';
import { anonId } from './services/admin';

const USER = '7f1c2a9e-3b4d-4e5f-8a6b-1c2d3e4f5a6b';

describe('익명 ID', () => {
  it('HMAC 앞 8자 · 키마다 다르고 sha256(user_id)와도 다르다', () => {
    const a = anonId(USER, 'key-a');
    expect(a).toMatch(/^[0-9a-f]{8}$/);
    expect(anonId(USER.toUpperCase(), 'key-a')).toBe(a);
    expect(anonId(USER, 'key-b')).not.toBe(a);
    expect(a).not.toBe(createHash('sha256').update(USER).digest('hex').slice(0, 8));
  });
});

describe('ANON_ID_SECRET', () => {
  afterEach(() => vi.restoreAllMocks());

  it('값이 있으면 그대로', () => {
    expect(anonIdSecret({ ANON_ID_SECRET: 's3cret', NODE_ENV: 'production' })).toBe('s3cret');
  });

  it('운영에서 없으면 오류', () => {
    expect(() => anonIdSecret({ NODE_ENV: 'production' })).toThrow('ANON_ID_SECRET');
  });

  it('개발에서 없으면 경고 후 고정 개발용 값', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const a = anonIdSecret({ NODE_ENV: 'development' });
    expect(anonIdSecret({})).toBe(a);
    expect(a.length).toBeGreaterThan(0);
    expect(warn).toHaveBeenCalledTimes(1);
  });
});

describe('피드백 중복', () => {
  it('unique 위반 → ALREADY_SUBMITTED', () => {
    const err = Object.assign(new Error('duplicate key'), { code: '23505' });
    expect(mapPgError(err, { uniqueViolation: 'ALREADY_SUBMITTED' })).toBe('ALREADY_SUBMITTED');
  });
});
