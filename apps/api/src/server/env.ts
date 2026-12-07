import { z } from 'zod';

/**
 * 환경 변수는 요청 시점에 읽는다(지연 평가).
 * 빌드 시점에는 DATABASE_URL 같은 값이 없어도 `next build`가 통과해야 한다.
 */
const EnvSchema = z.object({
  NODE_ENV: z.string().optional(),
  DATABASE_URL: z.string().min(1).optional(),
  SUPABASE_JWT_SECRET: z.string().min(1).optional(),
  AUTH_DEV_BYPASS: z.string().optional(),
  CORS_ORIGINS: z.string().optional(),
  KIOSK_DEVICE_KEYS: z.string().optional(),
  ANON_ID_SECRET: z.string().optional(),
  AUTH_MOCK: z.string().optional(),
});
export type Env = z.infer<typeof EnvSchema>;

export function readEnv(source: Record<string, string | undefined> = process.env): Env {
  const parsed = EnvSchema.safeParse(source);
  if (!parsed.success) throw new Error('invalid environment variables');
  return parsed.data;
}

type RequiredKey = 'DATABASE_URL' | 'SUPABASE_JWT_SECRET';

/** 없으면 설정 오류 → 응답은 INTERNAL, 이름만 서버 로그에 남는다 */
export function requireEnv(name: RequiredKey): string {
  const value = readEnv()[name];
  if (!value) throw new Error(`missing environment variable: ${name}`);
  return value;
}

/** 테스트용 mock 로그인: AUTH_MOCK=1 이고 production이 아닐 때만. production에서는 절대 켜지지 않는다. */
export function mockAuthEnabled(env: Pick<Env, 'AUTH_MOCK' | 'NODE_ENV'> = readEnv()): boolean {
  return env.AUTH_MOCK === '1' && env.NODE_ENV !== 'production';
}

const DEV_ANON_ID_SECRET = 'youp-dev-only-anon-id-secret';
let warnedAnonId = false;

/** 익명 ID용 HMAC 키. 운영에서 없으면 오류, 개발에서는 경고 후 고정 개발용 값 */
export function anonIdSecret(env: Pick<Env, 'ANON_ID_SECRET' | 'NODE_ENV'> = readEnv()): string {
  if (env.ANON_ID_SECRET) return env.ANON_ID_SECRET;
  if (env.NODE_ENV === 'production') throw new Error('missing environment variable: ANON_ID_SECRET');
  if (!warnedAnonId) {
    warnedAnonId = true;
    console.warn('[api] ANON_ID_SECRET is not set; using a fixed development value');
  }
  return DEV_ANON_ID_SECRET;
}

export function listEnv(value: string | undefined): string[] {
  return (value ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}
