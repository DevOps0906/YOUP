import pg from 'pg';
import { memoryDbEnabled, requireEnv } from './env';
import { memoryDb, memoryTx } from './memory-db';

/**
 * 서버 전용 DB 접근 (service_role 권한에 해당).
 * Supabase REST 없이 pg로 DB 함수를 직접 부른다. RLS를 거치지 않으므로
 * 개인 행을 읽는 쿼리는 반드시 user_id 조건을 직접 건다.
 */
export interface Db {
  query<R extends pg.QueryResultRow = pg.QueryResultRow>(text: string, values?: unknown[]): Promise<pg.QueryResult<R>>;
}

let pool: pg.Pool | undefined;

/** 읽기 전용 쿼리용 DB. DB_MODE=memory면 시연용 메모리 DB */
export function getPool(): Db {
  return memoryDbEnabled() ? memoryDb : postgresPool();
}

function postgresPool(): pg.Pool {
  if (!pool) {
    pool = new pg.Pool({ connectionString: requireEnv('DATABASE_URL'), max: 10, idleTimeoutMillis: 30_000 });
    pool.on('error', (err) => console.error('[api] pg pool error', { message: err.message }));
  }
  return pool;
}

export async function withTx<T>(fn: (db: Db) => Promise<T>): Promise<T> {
  if (memoryDbEnabled()) return memoryTx(fn);
  const client = await postgresPool().connect();
  let failure: Error | undefined;
  try {
    await client.query('begin');
    const result = await fn(client);
    await client.query('commit');
    return result;
  } catch (err) {
    failure = err instanceof Error ? err : new Error('transaction failed');
    await client.query('rollback').catch(() => undefined);
    throw err;
  } finally {
    // 실패한 연결은 풀에 돌려놓지 않고 버린다 (세션 상태가 남지 않게)
    client.release(failure);
  }
}

/** 트랜잭션 안에서 auth.uid()가 이 사용자를 가리키게 한다 (decide_*, 집계 뷰용) */
export async function setAuthClaims(db: Db, userId: string): Promise<void> {
  await db.query(
    `select set_config('request.jwt.claim.sub', $1, true),
            set_config('request.jwt.claims', json_build_object('sub', $1::text, 'role', 'authenticated')::text, true)`,
    [userId],
  );
}

export function withUser<T>(userId: string, fn: (db: Db) => Promise<T>): Promise<T> {
  return withTx(async (db) => {
    await setAuthClaims(db, userId);
    return fn(db);
  });
}

export function iso(value: Date): string;
export function iso(value: Date | null): string | null;
export function iso(value: Date | null): string | null {
  return value ? value.toISOString() : null;
}
