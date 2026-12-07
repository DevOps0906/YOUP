import { SignJWT } from 'jose';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { devBypassEnabled, requireUser } from './auth';
import { HttpError } from './errors';

const SECRET = 'test-jwt-secret-at-least-32-characters-long';
const USER = '7f1c2a9e-3b4d-4e5f-8a6b-1c2d3e4f5a6b';

function req(headers: Record<string, string>): Request {
  return new Request('http://localhost/api/me', { headers });
}

async function sign(
  claims: Record<string, unknown>,
  secret = SECRET,
  alg = 'HS256',
  opts: { exp?: boolean; aud?: string } = {},
): Promise<string> {
  const jwt = new SignJWT(claims).setProtectedHeader({ alg }).setIssuedAt().setAudience(opts.aud ?? 'authenticated');
  if (opts.exp !== false) jwt.setExpirationTime('5m');
  return jwt.sign(new TextEncoder().encode(secret));
}

async function codeOf(p: Promise<unknown>): Promise<string> {
  try {
    await p;
    return 'resolved';
  } catch (e) {
    return e instanceof HttpError ? e.code : 'other';
  }
}

describe('개발 우회 규칙', () => {
  it('AUTH_DEV_BYPASS=1 이고 production이 아닐 때만', () => {
    expect(devBypassEnabled({ AUTH_DEV_BYPASS: '1', NODE_ENV: 'development' })).toBe(true);
    expect(devBypassEnabled({ AUTH_DEV_BYPASS: '1', NODE_ENV: 'test' })).toBe(true);
    expect(devBypassEnabled({ AUTH_DEV_BYPASS: '1', NODE_ENV: 'production' })).toBe(false);
    expect(devBypassEnabled({ AUTH_DEV_BYPASS: 'true', NODE_ENV: 'development' })).toBe(false);
    expect(devBypassEnabled({ NODE_ENV: 'development' })).toBe(false);
  });

  it('production이면 x-dev-user를 무시한다', async () => {
    const r = req({ 'x-dev-user': USER });
    expect(await codeOf(requireUser(r, { AUTH_DEV_BYPASS: '1', NODE_ENV: 'production' }))).toBe('UNAUTHORIZED');
  });

  it('우회가 꺼져 있으면 x-dev-user를 무시한다', async () => {
    expect(await codeOf(requireUser(req({ 'x-dev-user': USER }), { NODE_ENV: 'development' }))).toBe('UNAUTHORIZED');
  });

  it('우회가 켜져 있으면 uuid 형식만 인정', async () => {
    const env = { AUTH_DEV_BYPASS: '1', NODE_ENV: 'development' };
    expect(await requireUser(req({ 'x-dev-user': USER.toUpperCase() }), env)).toEqual({ userId: USER });
    expect(await codeOf(requireUser(req({ 'x-dev-user': 'admin' }), env))).toBe('UNAUTHORIZED');
  });

  it('Bearer가 있으면 실패해도 개발 우회로 넘어가지 않는다', async () => {
    process.env.SUPABASE_JWT_SECRET = SECRET;
    const env = { AUTH_DEV_BYPASS: '1', NODE_ENV: 'development' };
    expect(await codeOf(requireUser(req({ authorization: 'Bearer nope', 'x-dev-user': USER }), env))).toBe('UNAUTHORIZED');
  });
});

describe('Supabase JWT', () => {
  const saved = process.env.SUPABASE_JWT_SECRET;
  beforeEach(() => {
    process.env.SUPABASE_JWT_SECRET = SECRET;
  });
  afterEach(() => {
    if (saved === undefined) delete process.env.SUPABASE_JWT_SECRET;
    else process.env.SUPABASE_JWT_SECRET = saved;
  });
  const env = { NODE_ENV: 'production' };

  it('맞는 서명 + authenticated → sub', async () => {
    const token = await sign({ sub: USER, role: 'authenticated' });
    expect(await requireUser(req({ authorization: `Bearer ${token}` }), env)).toEqual({ userId: USER });
  });

  it('다른 비밀값 · anon · sub 없음 · 헤더 없음 → UNAUTHORIZED', async () => {
    const wrong = await sign({ sub: USER, role: 'authenticated' }, 'another-secret-another-secret-another');
    const anon = await sign({ sub: USER, role: 'anon' });
    const noSub = await sign({ role: 'authenticated' });
    expect(await codeOf(requireUser(req({ authorization: `Bearer ${wrong}` }), env))).toBe('UNAUTHORIZED');
    expect(await codeOf(requireUser(req({ authorization: `Bearer ${anon}` }), env))).toBe('UNAUTHORIZED');
    expect(await codeOf(requireUser(req({ authorization: `Bearer ${noSub}` }), env))).toBe('UNAUTHORIZED');
    expect(await codeOf(requireUser(req({}), env))).toBe('UNAUTHORIZED');
  });

  it('exp 없음 · 만료 · aud 다름 → UNAUTHORIZED', async () => {
    const noExp = await sign({ sub: USER, role: 'authenticated' }, SECRET, 'HS256', { exp: false });
    const otherAud = await sign({ sub: USER, role: 'authenticated' }, SECRET, 'HS256', { aud: 'something-else' });
    const expired = await new SignJWT({ sub: USER, role: 'authenticated' })
      .setProtectedHeader({ alg: 'HS256' })
      .setAudience('authenticated')
      .setExpirationTime(Math.floor(Date.now() / 1000) - 60)
      .sign(new TextEncoder().encode(SECRET));
    for (const t of [noExp, otherAud, expired]) {
      expect(await codeOf(requireUser(req({ authorization: `Bearer ${t}` }), env))).toBe('UNAUTHORIZED');
    }
  });

  it('HS256 외 알고리즘은 거부', async () => {
    const token = await sign({ sub: USER, role: 'authenticated' }, SECRET, 'HS512');
    expect(await codeOf(requireUser(req({ authorization: `Bearer ${token}` }), env))).toBe('UNAUTHORIZED');
  });
});
