import { randomUUID } from 'node:crypto';
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { requireOperator, verifySupabaseJwt } from '../auth';
import type { Db } from '../db';
import { mockOperatorLogin, mockYouthLogin } from './mock-auth';

/** TEST_DATABASE_URL이 있을 때만. 한 트랜잭션 안에서 돌고 rollback */
const url = process.env.TEST_DATABASE_URL;
const SECRET = 'itest-jwt-secret-at-least-32-characters';

describe.skipIf(!url)('mock 로그인 (DB 통합)', () => {
  let client: pg.Client;
  const db: Db = { query: (text, values) => client.query(text, values) };
  const account = `itest-${randomUUID().slice(0, 8)}`;

  beforeAll(async () => {
    client = new pg.Client({ connectionString: url });
    await client.connect();
    await client.query('begin');
  });
  afterAll(async () => {
    await client?.query('rollback').catch(() => undefined);
    await client?.end();
  });

  it('청년: 처음엔 가입 + 가입 포인트, 두 번째는 같은 id · 포인트 없음', async () => {
    const first = await mockYouthLogin(db, { provider: 'kakao', account }, SECRET);
    expect(first.isNewUser).toBe(true);
    expect(first.signupPoints).toBeGreaterThan(0);
    expect(await verifySupabaseJwt(first.accessToken, SECRET)).toBe(first.userId);

    const again = await mockYouthLogin(db, { provider: 'kakao', account }, SECRET);
    expect(again.userId).toBe(first.userId);
    expect(again.isNewUser).toBe(false);
    expect(again.signupPoints).toBe(0);

    const { rows } = await client.query<{ n: number }>(
      `select count(*)::int as n from audit_log where action = 'auth.mock_login' and target_id = $1`,
      [first.userId],
    );
    expect(rows[0]!.n).toBe(2);
  });

  it('탈퇴한 청년은 401', async () => {
    const acc = `${account}-del`;
    const r = await mockYouthLogin(db, { provider: 'naver', account: acc }, SECRET);
    await client.query('update profiles set deleted_at = now() where id = $1', [r.userId]);
    await expect(mockYouthLogin(db, { provider: 'naver', account: acc }, SECRET)).rejects.toMatchObject({ code: 'UNAUTHORIZED' });
  });

  it('운영자: 역할 upsert, 청년과 다른 id', async () => {
    const viewer = await mockOperatorLogin(db, { account, orgRole: 'viewer' }, SECRET);
    expect(viewer.signupPoints).toBe(0);
    expect((await requireOperator(db, viewer.userId)).role).toBe('viewer');
    const admin = await mockOperatorLogin(db, { account, orgRole: 'admin' }, SECRET);
    expect(admin.userId).toBe(viewer.userId);
    expect((await requireOperator(db, admin.userId)).role).toBe('admin');

    const youth = await mockYouthLogin(db, { provider: 'kakao', account }, SECRET);
    expect(youth.userId).not.toBe(admin.userId);
  });
});
