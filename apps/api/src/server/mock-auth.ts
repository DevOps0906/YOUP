import { createHash } from 'node:crypto';
import { SignJWT } from 'jose';

/**
 * 테스트용 mock 소셜 로그인 (명세 01의 임시판).
 * 실제 Supabase Auth를 붙이면 이 파일과 services/mock-auth.ts, app/api/auth/mock/** 를 지운다.
 * 발급 토큰은 Supabase JWT와 같은 형식이라 verifySupabaseJwt를 그대로 통과한다.
 */
export type MockKind = 'youth' | 'operator';

/** 운영자 요청에는 provider가 없어 id 계산에 'mock'을 쓴다 */
export const OPERATOR_PROVIDER = 'mock';

export const MOCK_TOKEN_TTL_SECONDS = 7 * 24 * 60 * 60;

/** sha256('youp-mock:<kind>:<provider>:<account>') 앞 32 hex → 8-4-4-4-12. 같은 계정이면 언제나 같은 id */
export function mockUserId(kind: MockKind, provider: string, account: string): string {
  const hex = createHash('sha256').update(`youp-mock:${kind}:${provider}:${account}`).digest('hex').slice(0, 32);
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20, 32)}`;
}

export function defaultNickname(account: string): string {
  return `테스트${account.slice(0, 8)}`.slice(0, 20);
}

export async function issueMockToken(
  userId: string,
  secret: string,
  nowMs: number = Date.now(),
): Promise<{ accessToken: string; expiresAt: string }> {
  const iat = Math.floor(nowMs / 1000);
  const exp = iat + MOCK_TOKEN_TTL_SECONDS;
  const accessToken = await new SignJWT({ role: 'authenticated', app_metadata: { provider: 'mock' } })
    .setProtectedHeader({ alg: 'HS256', typ: 'JWT' })
    .setSubject(userId)
    .setAudience('authenticated')
    .setIssuer('youp-mock')
    .setIssuedAt(iat)
    .setExpirationTime(exp)
    .sign(new TextEncoder().encode(secret));
  return { accessToken, expiresAt: new Date(exp * 1000).toISOString() };
}
