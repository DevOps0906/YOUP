import { readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import type { QueryResult, QueryResultRow } from 'pg';
import type { Db } from './db';

/**
 * 시연용 메모리 DB (DB_MODE=memory, 운영 금지).
 * PGlite(WASM Postgres)를 프로세스 안에 띄우고 packages/db의 prelude → 마이그레이션 → 시드 → 시연 데이터를
 * 그대로 적용한다. DB 함수(적립·인증·출석)가 실제로 돌기 때문에 흐름은 진짜 DB와 같다. 재시작하면 초기화된다.
 */
type Lite = import('@electric-sql/pglite').PGlite;

let instance: Promise<Lite> | undefined;
let chain: Promise<unknown> = Promise.resolve();

function sqlDir(): string {
  return process.env.DB_SQL_DIR ?? resolve(process.cwd(), '../../packages/db');
}

async function boot(): Promise<Lite> {
  const [{ PGlite }, { pgcrypto }, { citext }, { vector }] = await Promise.all([
    import('@electric-sql/pglite'),
    import('@electric-sql/pglite/contrib/pgcrypto'),
    import('@electric-sql/pglite/contrib/citext'),
    import('@electric-sql/pglite-pgvector'),
  ]);
  const db = new PGlite({ extensions: { pgcrypto, citext, vector } });
  const dir = sqlDir();
  const files = [
    'tests/test_prelude.sql',
    ...readdirSync(resolve(dir, 'supabase/migrations'))
      .filter((f) => f.endsWith('.sql'))
      .sort()
      .map((f) => `supabase/migrations/${f}`),
    'supabase/seed.sql',
  ];
  const started = Date.now();
  for (const f of files) await db.exec(readFileSync(resolve(dir, f), 'utf8'));
  // 시연 데이터: demo/seed-demo.sql 다음 기능별 demo/seed-demo-<slug>.sql (이름순)
  const demoDir = resolve(process.cwd(), 'demo');
  const extra = readdirSync(demoDir).filter((n) => /^seed-demo-.+\.sql$/.test(n)).sort();
  for (const f of ['seed-demo.sql', ...extra]) {
    await db.exec(readFileSync(resolve(demoDir, f), 'utf8'));
  }
  console.warn(`[api] DB_MODE=memory: 시연용 메모리 DB 준비 (${Date.now() - started}ms, 재시작하면 초기화)`);
  return db;
}

function lite(): Promise<Lite> {
  instance ??= boot().catch((err: unknown) => {
    instance = undefined;
    throw err;
  });
  return instance;
}

/** PGlite 연결은 하나라서 쿼리·트랜잭션을 차례로 처리한다 */
function serial<T>(fn: () => Promise<T>): Promise<T> {
  const run = chain.then(fn, fn);
  chain = run.catch(() => undefined);
  return run;
}

function wrap(db: Lite): Db {
  return {
    async query<R extends QueryResultRow = QueryResultRow>(text: string, values?: unknown[]) {
      const r = await db.query<R>(text, values as unknown[] | undefined);
      // PGlite는 SELECT의 affectedRows를 0으로 준다 → pg처럼 돌려준 행 수와 바뀐 행 수 중 큰 값
      return { rows: r.rows, rowCount: Math.max(r.affectedRows ?? 0, r.rows.length) } as unknown as QueryResult<R>;
    },
  };
}

export const memoryDb: Db = {
  query(text, values) {
    return serial(async () => wrap(await lite()).query(text, values));
  },
};

export function memoryTx<T>(fn: (db: Db) => Promise<T>): Promise<T> {
  return serial(async () => {
    const db = await lite();
    await db.query('begin');
    try {
      const result = await fn(wrap(db));
      await db.query('commit');
      return result;
    } catch (err) {
      await db.query('rollback').catch(() => undefined);
      throw err;
    }
  });
}

/**
 * LISTEN (실시간 현황용). 연결이 하나라 열린 트랜잭션 안에서 LISTEN이 실행되면 롤백에 함께 사라지므로
 * 쿼리와 같은 순서 줄(serial)로 보낸다. 돌려받은 함수로 해제한다.
 */
export function memoryListen(channel: string, onPayload: (payload: string) => void): Promise<() => Promise<void>> {
  return serial(async () => {
    const db = await lite();
    const unlisten = await db.listen(channel, onPayload);
    return () => serial(() => unlisten());
  });
}
