import { jwtVerify } from 'jose';
import { z } from 'zod';
import type { Db } from './db';
import { readEnv, requireEnv, type Env } from './env';
import { HttpError } from './errors';

// 사용자 ID 형식만 본다 (버전 비트는 보지 않음: Supabase·시연 데이터 모두 허용)
const UserId = z.guid();

export interface AuthUser {
  userId: string;
}

/** 개발 우회는 AUTH_DEV_BYPASS=1 이고 production이 아닐 때만 켜진다 */
export function devBypassEnabled(env: Pick<Env, 'AUTH_DEV_BYPASS' | 'NODE_ENV'>): boolean {
  return env.AUTH_DEV_BYPASS === '1' && env.NODE_ENV !== 'production';
}

export async function verifySupabaseJwt(token: string, secret: string): Promise<string> {
  let payload: Record<string, unknown>;
  try {
    ({ payload } = await jwtVerify(token, new TextEncoder().encode(secret), {
      algorithms: ['HS256'],
      audience: 'authenticated', // Supabase 기본 aud
      requiredClaims: ['exp', 'sub'],
    }));
  } catch {
    throw new HttpError('UNAUTHORIZED');
  }
  if (payload.role !== 'authenticated') throw new HttpError('UNAUTHORIZED');
  const sub = UserId.safeParse(payload.sub);
  if (!sub.success) throw new HttpError('UNAUTHORIZED');
  return sub.data.toLowerCase();
}

/**
 * Authorization: Bearer <Supabase JWT> → 사용자 ID.
 * Bearer가 있으면 그것만 본다(실패해도 개발 우회로 넘어가지 않음).
 */
export async function requireUser(req: Request, env: Env = readEnv()): Promise<AuthUser> {
  const header = req.headers.get('authorization');
  if (header) {
    const match = /^Bearer\s+(\S+)$/i.exec(header);
    if (!match?.[1]) throw new HttpError('UNAUTHORIZED');
    return { userId: await verifySupabaseJwt(match[1], requireEnv('SUPABASE_JWT_SECRET')) };
  }
  if (devBypassEnabled(env)) {
    const dev = UserId.safeParse(req.headers.get('x-dev-user'));
    if (dev.success) return { userId: dev.data.toLowerCase() };
  }
  throw new HttpError('UNAUTHORIZED');
}

/** 탈퇴(profiles.deleted_at 있음)한 사용자는 인증 실패로 본다. 프로필이 아직 없으면 통과(경로가 판단). */
export async function assertNotDeleted(db: Db, userId: string): Promise<void> {
  // auth.users에 없는 사용자(메모리 DB 초기화 뒤 남은 예전 토큰 등)와 탈퇴한 사용자는 401 → 다시 로그인.
  // 프로필이 아직 없는 신규 사용자는 통과(deleted=false).
  const { rows } = await db.query<{ deleted: boolean }>(
    `select p.deleted_at is not null as deleted from auth.users u left join profiles p on p.id = u.id where u.id = $1`,
    [userId],
  );
  if (!rows[0] || rows[0].deleted) throw new HttpError('UNAUTHORIZED');
}

/** 청년 경로 공통: 토큰 확인 + 탈퇴 여부 확인 */
export async function requireYouth(req: Request, db: Db, env: Env = readEnv()): Promise<AuthUser> {
  const user = await requireUser(req, env);
  await assertNotDeleted(db, user.userId);
  return user;
}

export type OrgRole = 'admin' | 'manager' | 'viewer';

export interface Operator {
  userId: string;
  orgId: string;
  role: OrgRole;
}

/** 결정(보류·승인함)은 admin·manager만. L3는 DB 함수가 admin을 다시 확인한다. */
export const DECIDER_ROLES: readonly OrgRole[] = ['admin', 'manager'];

/**
 * 운영자 API: org_members에 행이 있어야 한다(없으면 403). 여러 기관이면 가장 먼저 등록된 기관.
 * roles를 주면 그 역할일 때만 허용(아니면 403).
 */
export async function requireOperator(db: Db, userId: string, opts: { roles?: readonly OrgRole[] } = {}): Promise<Operator> {
  const { rows } = await db.query<{ org_id: string; role: OrgRole }>(
    `select org_id, role::text as role from org_members where user_id = $1 order by created_at, org_id limit 1`,
    [userId],
  );
  const row = rows[0];
  if (!row) {
    // DB에 없는 사용자(메모리 DB 초기화 뒤 남은 예전 토큰 등)는 401 → 콘솔이 로그인 화면으로 보낸다
    const known = await db.query(`select 1 from auth.users where id = $1`, [userId]);
    throw new HttpError(known.rowCount ? 'FORBIDDEN' : 'UNAUTHORIZED');
  }
  if (opts.roles && !opts.roles.includes(row.role)) throw new HttpError('FORBIDDEN');
  return { userId, orgId: row.org_id, role: row.role };
}
