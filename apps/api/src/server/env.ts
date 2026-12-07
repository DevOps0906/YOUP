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
  DB_MODE: z.enum(['memory', 'postgres']).optional(),
});
export type Env = z.infer<typeof EnvSchema>;

/** 시연용 메모리 DB: DB_MODE=memory 이고 production이 아닐 때만 */
export function memoryDbEnabled(env: Pick<Env, 'DB_MODE' | 'NODE_ENV'> = readEnv()): boolean {
  return env.DB_MODE === 'memory' && env.NODE_ENV !== 'production';
}

/** 메모리 DB 시연 모드의 기본값 (비밀 아님, 시연 전용). 직접 준 값이 있으면 그 값을 쓴다 */
const DEMO_DEFAULTS = {
  AUTH_MOCK: '1',
  SUPABASE_JWT_SECRET: 'youp-demo-only-jwt-secret-not-for-production',
  CORS_ORIGINS: 'http://localhost:3000,http://localhost:3001,http://127.0.0.1:3000,http://127.0.0.1:3001',
  KIOSK_DEVICE_KEYS: 'demo-kiosk',
} as const;

export function readEnv(source: Record<string, string | undefined> = process.env): Env {
  const parsed = EnvSchema.safeParse(source);
  if (!parsed.success) throw new Error('invalid environment variables');
  const env = parsed.data;
  if (!memoryDbEnabled(env)) return env;
  return {
    ...env,
    AUTH_MOCK: env.AUTH_MOCK ?? DEMO_DEFAULTS.AUTH_MOCK,
    SUPABASE_JWT_SECRET: env.SUPABASE_JWT_SECRET ?? DEMO_DEFAULTS.SUPABASE_JWT_SECRET,
    CORS_ORIGINS: env.CORS_ORIGINS ?? DEMO_DEFAULTS.CORS_ORIGINS,
    KIOSK_DEVICE_KEYS: env.KIOSK_DEVICE_KEYS ?? DEMO_DEFAULTS.KIOSK_DEVICE_KEYS,
  };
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
