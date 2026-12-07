import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ApiError, AuthConfigResponse } from '@youp/core/contracts';
import { GET as configGET } from '../app/api/auth/config/route';
import { POST as loginPOST } from '../app/api/auth/mock/login/route';
import { POST as operatorPOST } from '../app/api/auth/mock/operator/route';
import { verifySupabaseJwt } from './auth';
import { mockAuthEnabled } from './env';
import { MOCK_TOKEN_TTL_SECONDS, defaultNickname, issueMockToken, mockUserId } from './mock-auth';

const SECRET = 'test-jwt-secret-at-least-32-characters-long';

describe('mock 사용자 id', () => {
  it('같은 입력이면 같은 id, uuid 형식', () => {
    const a = mockUserId('youth', 'kakao', 'minji');
    expect(a).toBe(mockUserId('youth', 'kakao', 'minji'));
    expect(a).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/);
  });

  it('kind · provider · account가 다르면 다른 id', () => {
    const a = mockUserId('youth', 'kakao', 'minji');
    expect(mockUserId('operator', 'kakao', 'minji')).not.toBe(a);
    expect(mockUserId('youth', 'naver', 'minji')).not.toBe(a);
    expect(mockUserId('youth', 'kakao', 'minji2')).not.toBe(a);
  });

  it('기본 닉네임은 20자 안', () => {
    expect(defaultNickname('abcdefghijklmnop')).toBe('테스트abcdefgh');
    expect(defaultNickname('a'.repeat(40)).length).toBeLessThanOrEqual(20);
  });
});

describe('mockAuthEnabled', () => {
  it('AUTH_MOCK=1 이고 production이 아닐 때만', () => {
    expect(mockAuthEnabled({ AUTH_MOCK: '1', NODE_ENV: 'development' })).toBe(true);
    expect(mockAuthEnabled({ AUTH_MOCK: '1', NODE_ENV: 'test' })).toBe(true);
    expect(mockAuthEnabled({ AUTH_MOCK: '1', NODE_ENV: 'production' })).toBe(false);
    expect(mockAuthEnabled({ AUTH_MOCK: 'true', NODE_ENV: 'development' })).toBe(false);
    expect(mockAuthEnabled({ NODE_ENV: 'development' })).toBe(false);
  });
});

describe('mock 토큰', () => {
  it('verifySupabaseJwt를 그대로 통과하고 7일 뒤 만료', async () => {
    const id = mockUserId('youth', 'google', 'tester');
    const now = Date.now();
    const { accessToken, expiresAt } = await issueMockToken(id, SECRET, now);
    expect(await verifySupabaseJwt(accessToken, SECRET)).toBe(id);
    const diff = Date.parse(expiresAt) - now;
    expect(Math.abs(diff - MOCK_TOKEN_TTL_SECONDS * 1000)).toBeLessThan(2000);
  });

  it('다른 비밀값으로는 통과하지 못한다', async () => {
    const { accessToken } = await issueMockToken(mockUserId('youth', 'google', 'tester'), SECRET);
    await expect(verifySupabaseJwt(accessToken, 'another-secret-another-secret-another')).rejects.toMatchObject({ code: 'UNAUTHORIZED' });
  });
});

describe('mock 로그인 경로', () => {
  const saved = { AUTH_MOCK: process.env.AUTH_MOCK, NODE_ENV: process.env.NODE_ENV };
  const env = process.env as Record<string, string | undefined>;
  const post = (body: unknown) =>
    new Request('http://localhost/api/auth/mock/login', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    });

  beforeEach(() => {
    delete env.AUTH_MOCK;
  });
  afterEach(() => {
    for (const [k, v] of Object.entries(saved)) {
      if (v === undefined) delete env[k];
      else env[k] = v;
    }
  });

  it('꺼져 있으면 404 NOT_FOUND, config는 supabase', async () => {
    const res = await loginPOST(post({ provider: 'kakao', account: 'minji' }), undefined);
    expect(res.status).toBe(404);
    expect(ApiError.parse(await res.json()).error.code).toBe('NOT_FOUND');
    expect((await operatorPOST(post({ account: 'op', orgRole: 'admin' }), undefined)).status).toBe(404);
    expect(AuthConfigResponse.parse(await (await configGET(new Request('http://localhost/api/auth/config'), undefined)).json()).mode).toBe('supabase');
  });

  it('production에서는 AUTH_MOCK=1이어도 404', async () => {
    env.AUTH_MOCK = '1';
    env.NODE_ENV = 'production';
    expect((await loginPOST(post({ provider: 'kakao', account: 'minji' }), undefined)).status).toBe(404);
    expect(AuthConfigResponse.parse(await (await configGET(new Request('http://localhost/api/auth/config'), undefined)).json()).mode).toBe('supabase');
  });

  it('켜져 있으면 config는 mock, 잘못된 요청은 400', async () => {
    env.AUTH_MOCK = '1';
    env.NODE_ENV = 'test';
    const cfg = AuthConfigResponse.parse(await (await configGET(new Request('http://localhost/api/auth/config'), undefined)).json());
    expect(cfg).toEqual({ mode: 'mock', providers: ['kakao', 'naver', 'apple', 'google'] });
    const res = await loginPOST(post({ provider: 'kakao', account: 'Not Valid!' }), undefined);
    expect(res.status).toBe(400);
    expect((await operatorPOST(post({ account: 'op', orgRole: 'owner' }), undefined)).status).toBe(400);
  });
});
