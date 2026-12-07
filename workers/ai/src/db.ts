import pg from 'pg';

/** 워커가 쓰는 DB 접근 (service_role에 해당). 테스트에서는 가짜 Db로 바꾼다. */
export interface Db {
  query<R extends pg.QueryResultRow = pg.QueryResultRow>(text: string, values?: unknown[]): Promise<{ rows: R[]; rowCount: number | null }>;
}

export function createPool(connectionString: string): pg.Pool {
  const pool = new pg.Pool({ connectionString, max: 4, idleTimeoutMillis: 30_000 });
  pool.on('error', (err) => console.error('[ai-worker] pg pool error', { message: err.message }));
  return pool;
}

/** 한 트랜잭션 안에서 실행. 가짜 Db(테스트)는 pool이 아니면 그대로 넘긴다. */
export async function withTx<T>(db: Db, fn: (tx: Db) => Promise<T>): Promise<T> {
  if (!(db instanceof pg.Pool)) return fn(db);
  const client = await db.connect();
  let failure: Error | undefined;
  try {
    await client.query('begin');
    const out = await fn(client);
    await client.query('commit');
    return out;
  } catch (err) {
    failure = err instanceof Error ? err : new Error('transaction failed');
    await client.query('rollback').catch(() => undefined);
    throw err;
  } finally {
    client.release(failure);
  }
}
