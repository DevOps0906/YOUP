import { afterEach, describe, expect, it, vi } from 'vitest';
import { EventKind, LedgerReason } from '@youp/core/contracts';
import { DECIDER_ROLES, assertNotDeleted, requireOperator, type Operator } from './auth';
import type { Db } from './db';
import { enumOr } from './enum';
import { HttpError, mapPgError } from './errors';
import { decideHold, decideProposal } from './services/admin';
import { MonthQuery } from './services/me';

const USER = '7f1c2a9e-3b4d-4e5f-8a6b-1c2d3e4f5a6b';

/** 쿼리 순서대로 정해 둔 행을 돌려주는 가짜 DB */
function fakeDb(...results: Record<string, unknown>[][]): Db & { sql: string[] } {
  const sql: string[] = [];
  return {
    sql,
    async query(text: string) {
      sql.push(text);
      const rows = results.shift() ?? [];
      return { rows, rowCount: rows.length, command: '', oid: 0, fields: [] } as never;
    },
  };
}

async function codeOf(p: Promise<unknown>): Promise<string> {
  try {
    await p;
    return 'resolved';
  } catch (e) {
    return e instanceof HttpError ? e.code : 'other';
  }
}

describe('운영자 역할', () => {
  const ORG = '00000000-0000-0000-0000-0000000000a1';

  it('결정은 admin·manager만, viewer는 403', async () => {
    for (const role of ['admin', 'manager'] as const) {
      const op = await requireOperator(fakeDb([{ org_id: ORG, role }]), USER, { roles: DECIDER_ROLES });
      expect(op.role).toBe(role);
    }
    expect(await codeOf(requireOperator(fakeDb([{ org_id: ORG, role: 'viewer' }]), USER, { roles: DECIDER_ROLES }))).toBe('FORBIDDEN');
  });

  it('읽기는 viewer도 허용, 소속 없으면 403, DB에 없는 사용자(예전 토큰)는 401', async () => {
    expect((await requireOperator(fakeDb([{ org_id: ORG, role: 'viewer' }]), USER)).role).toBe('viewer');
    expect(await codeOf(requireOperator(fakeDb([], [{ '?column?': 1 }]), USER))).toBe('FORBIDDEN');
    expect(await codeOf(requireOperator(fakeDb([], []), USER))).toBe('UNAUTHORIZED');
  });

  it('다른 기관의 보류·제안 결정은 404이고 DB 함수를 부르지 않는다', async () => {
    const op: Operator = { userId: USER, orgId: ORG, role: 'admin' };
    const holdDb = fakeDb([]);
    expect(await codeOf(decideHold(holdDb, op, USER, true))).toBe('NOT_FOUND');
    expect(holdDb.sql.some((s) => s.includes('decide_hold'))).toBe(false);

    const propDb = fakeDb([]);
    expect(await codeOf(decideProposal(propDb, op, 1, true))).toBe('NOT_FOUND');
    expect(propDb.sql.some((s) => s.includes('decide_proposal'))).toBe(false);

    const okDb = fakeDb([{ '?column?': 1 }], []);
    await decideProposal(okDb, op, 1, true);
    expect(okDb.sql.some((s) => s.includes('decide_proposal'))).toBe(true);
  });
});

describe('탈퇴 사용자', () => {
  it('deleted_at 있으면 401, 없거나 프로필이 아직 없으면 통과, auth.users에 없으면(예전 토큰) 401', async () => {
    expect(await codeOf(assertNotDeleted(fakeDb([{ deleted: true }]), USER))).toBe('UNAUTHORIZED');
    // 프로필이 없어도 left join이라 deleted=false 행이 나온다
    expect(await codeOf(assertNotDeleted(fakeDb([{ deleted: false }]), USER))).toBe('resolved');
    expect(await codeOf(assertNotDeleted(fakeDb([]), USER))).toBe('UNAUTHORIZED');
  });
});

describe('month 검증', () => {
  it('연도 2000~2100 · 월 01~12', () => {
    for (const m of ['2000-01', '2026-12', '2100-12']) expect(MonthQuery.safeParse({ month: m }).success).toBe(true);
    for (const m of ['1999-12', '2101-01', '2026-00', '2026-13', '2026-1', 'abcd-ef']) {
      expect(MonthQuery.safeParse({ month: m }).success).toBe(false);
    }
  });

  it('pg 날짜 오류 → BAD_REQUEST', () => {
    for (const code of ['22007', '22008', '22P02']) expect(mapPgError(Object.assign(new Error('x'), { code }))).toBe('BAD_REQUEST');
  });
});

describe('DB enum 대체값', () => {
  afterEach(() => vi.restoreAllMocks());

  it('모르는 값은 대체하고 경고는 한 번', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    expect(enumOr(EventKind, 'exhibition', 'other', 'EventKind')).toBe('exhibition');
    expect(enumOr(EventKind, 'hologram', 'other', 'EventKind')).toBe('other');
    expect(enumOr(EventKind, 'hologram', 'other', 'EventKind')).toBe('other');
    expect(enumOr(LedgerReason, 'lottery', 'adjust', 'LedgerReason')).toBe('adjust');
    expect(warn).toHaveBeenCalledTimes(2);
  });
});
