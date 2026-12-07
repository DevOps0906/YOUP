import { z } from 'zod';
import { IsoDateTime, Uuid } from './common';

/**
 * 소셜 로그인 — 지금은 테스트용 mock만 있다(명세 01).
 * 실제 카카오·네이버·Apple·Google 로그인은 Supabase Auth를 붙일 때 추가하고,
 * 그때도 api가 받는 토큰 형식(Supabase JWT: aud=authenticated, role=authenticated)은 같다.
 */
export const AuthProvider = z.enum(['kakao', 'naver', 'apple', 'google']);
export type AuthProvider = z.infer<typeof AuthProvider>;

export const AgeBand = z.enum(['19-24', '25-29', '30-34', '35-39']);
export const OrgRole = z.enum(['admin', 'manager', 'viewer']);

/** GET /api/auth/config — 화면이 어떤 로그인을 보여 줄지 */
export const AuthConfigResponse = z.object({
  mode: z.enum(['mock', 'supabase']),
  providers: z.array(AuthProvider),
});
export type AuthConfigResponse = z.infer<typeof AuthConfigResponse>;

/** 테스트 계정 이름: 같은 provider + account면 언제나 같은 사용자 */
const MockAccount = z.string().regex(/^[a-z0-9_-]{1,40}$/);

/** POST /api/auth/mock/login — 청년 테스트 로그인(처음이면 가입 + 가입 포인트) */
export const MockLoginRequest = z.object({
  provider: AuthProvider,
  account: MockAccount,
  nickname: z.string().trim().min(1).max(20).optional(),
  ageBand: AgeBand.optional(),
  neighborhoodId: Uuid.optional(),
});
export type MockLoginRequest = z.infer<typeof MockLoginRequest>;

/** POST /api/auth/mock/operator — 기관 운영자 테스트 로그인 */
export const MockOperatorLoginRequest = z.object({
  account: MockAccount,
  orgRole: OrgRole,
});
export type MockOperatorLoginRequest = z.infer<typeof MockOperatorLoginRequest>;

export const LoginResponse = z.object({
  mode: z.literal('mock'),
  accessToken: z.string(),
  expiresAt: IsoDateTime,
  userId: Uuid,
  isNewUser: z.boolean(),
  /** 가입 포인트(처음 가입한 청년만, 원장에 실제 들어간 값). 그 외 0 */
  signupPoints: z.number().int(),
});
export type LoginResponse = z.infer<typeof LoginResponse>;
