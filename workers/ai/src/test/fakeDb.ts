import type { Db } from '../db';

/** 테스트용 가짜 Db: SQL에 든 글자(또는 정규식)로 응답 행을 고른다. 모든 호출을 기록한다. */
export type Route = [match: string | RegExp, rows: unknown[] | ((values: unknown[]) => unknown[] | undefined)];

export interface FakeDb {
  db: Db;
  calls: Array<{ text: string; values: unknown[] }>;
  find: (needle: string) => Array<{ text: string; values: unknown[] }>;
}

export function fakeDb(routes: Route[] = []): FakeDb {
  const calls: FakeDb['calls'] = [];
  const db: Db = {
    async query(text, values = []) {
      calls.push({ text, values });
      for (const [m, r] of routes) {
        if (typeof m === 'string' ? text.includes(m) : m.test(text)) {
          const rows = (typeof r === 'function' ? r(values) : r) ?? [];
          return { rows: rows as never[], rowCount: rows.length };
        }
      }
      return { rows: [], rowCount: 0 };
    },
  };
  return { db, calls, find: (needle) => calls.filter((c) => c.text.includes(needle)) };
}

/** 권한 표(seed.sql과 같은 값) */
export const SEED_PERMISSIONS: Record<string, string> = {
  'recommender:recommendations.generate': 'L0',
  'previewer:feedback.summarize': 'L0',
  'collector:event_sources.store': 'L1',
  'fraud_rules:points.hold': 'L1',
  'previewer:events.publish': 'L2',
  'collector:events.publish': 'L2',
  'reporter:point_rules.change': 'L3',
};

export const permissionRoute = (table: Record<string, string> = SEED_PERMISSIONS): Route => [
  'from agent_permissions',
  (v) => {
    const level = table[`${String(v[0])}:${String(v[1])}`];
    return level ? [{ level }] : [];
  },
];

/** 감사 로그 호출에서 (action, result) 쌍 */
export function audits(f: FakeDb): Array<[string, string]> {
  return f.find('write_audit').map((c) => [String(c.values[3]), String(c.values[6])]);
}
