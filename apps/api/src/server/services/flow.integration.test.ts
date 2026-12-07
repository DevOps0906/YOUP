import { randomUUID } from 'node:crypto';
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { currentStep } from '@youp/core/domain';
import { requireOperator } from '../auth';
import { setAuthClaims, type Db } from '../db';
import { mapPgError } from '../errors';
import { qrToken, verifyQrToken } from '../qr';
import { anonId, decideHold, getOverview, listHolds, listProposals } from './admin';
import { checkin, kioskQrToken, stampAttendance, submitFeedback } from './checkin';
import { getMe, getPoints } from './me';
import { getRecommendations } from './recommend';

/**
 * DB 통합 테스트: TEST_DATABASE_URL(0001 + seed 적용된 DB)이 있을 때만 돈다.
 * 한 트랜잭션 안에서 실행하고 끝나면 rollback 한다.
 */
const url = process.env.TEST_DATABASE_URL;
const ORG = '00000000-0000-0000-0000-0000000000a1';
const NBH = '00000000-0000-0000-0000-0000000000b1';
const SITE = '00000000-0000-0000-0000-0000000000e1';
const NEAR = { lat: 37.5014, lng: 127.0373 };

describe.skipIf(!url)('MVP 흐름 (DB 통합)', () => {
  let client: pg.Client;
  const db: Db = { query: (text, values) => client.query(text, values) };
  const A = randomUUID();
  const OP = randomUUID();
  const others = [randomUUID(), randomUUID(), randomUUID()];

  async function expectPgCode(p: Promise<unknown>, ctx: Parameters<typeof mapPgError>[1] = {}): Promise<string | null> {
    await client.query('savepoint t');
    try {
      await p;
      return 'resolved';
    } catch (e) {
      await client.query('rollback to savepoint t');
      return mapPgError(e, ctx);
    }
  }

  async function token(step: number): Promise<string> {
    const { rows } = await client.query<{ secret: Buffer }>('select secret from qr_sites where id = $1', [SITE]);
    return qrToken(rows[0]!.secret, SITE, step);
  }

  beforeAll(async () => {
    client = new pg.Client({ connectionString: url });
    await client.connect();
    await client.query('begin');
    for (const id of [A, OP, ...others]) await client.query('insert into auth.users (id) values ($1)', [id]);
    for (const [i, id] of [A, ...others].entries()) {
      await client.query(
        `insert into profiles (id, nickname, age_band, provider, org_id, neighborhood_id, current_stage)
         values ($1, $2, '25-29', 'kakao', $3, $4, 1)`,
        [id, `[테스트${i}]`, ORG, NBH],
      );
    }
    await client.query(`insert into org_members (org_id, user_id, role) values ($1, $2, 'admin')`, [ORG, OP]);
  });

  afterAll(async () => {
    await client?.query('rollback').catch(() => undefined);
    await client?.end();
  });

  it('QR 인증 → 원장에 들어간 포인트를 돌려준다', async () => {
    const step = currentStep();
    const res = await checkin(db, A, { site: SITE, step, token: await token(step), ...NEAR, deviceId: 'itest-device-A' });
    expect(res.status).toBe('ok');
    expect(res.points).toBeGreaterThan(0);
    expect(res.eventTitle.length).toBeGreaterThan(0);
    const { rows } = await client.query<{ s: number }>(
      `select coalesce(sum(amount),0)::int as s from points_ledger where user_id = $1 and ref_id = $2`,
      [A, res.checkinId],
    );
    expect(rows[0]!.s).toBe(res.points);
  });

  it('같은 스팟 하루 두 번 → ALREADY_CHECKED_IN', async () => {
    const step = currentStep();
    const again = checkin(db, A, { site: SITE, step, token: await token(step), ...NEAR, deviceId: 'itest-device-A' });
    expect(await expectPgCode(again, { uniqueViolation: 'ALREADY_CHECKED_IN' })).toBe('ALREADY_CHECKED_IN');
  });

  it('틀린 토큰은 DB 전에 막는다', async () => {
    const step = currentStep();
    await expect(checkin(db, A, { site: SITE, step, token: 'AAAAAAAAAAAA', ...NEAR, deviceId: 'itest-device-A' })).rejects.toMatchObject({
      code: 'QR_INVALID',
    });
  });

  it('출석 → 피드백 → 잔액 = 원장 합계', async () => {
    const att = await stampAttendance(db, A);
    expect(att.attendedLast7).toBe(1);
    expect(await expectPgCode(stampAttendance(db, A), { uniqueViolation: 'ALREADY_ATTENDED' })).toBe('ALREADY_ATTENDED');

    const me = await getMe(db, A);
    expect(me.checkedInToday).toBe(true);
    expect(me.attendedToday).toBe(true);

    const { rows } = await client.query<{ id: string }>('select id from checkins where user_id = $1', [A]);
    const fb = await submitFeedback(db, A, { checkinId: rows[0]!.id, choice: 'good' });
    expect(fb.points).toBeGreaterThanOrEqual(0);

    const pts = await getPoints(db, A);
    const sum = pts.ledger.reduce((acc, l) => acc + l.amount, 0);
    expect(pts.balance).toBe(sum);
    expect(pts.expiringIn30Days).toBeLessThanOrEqual(pts.balance);
  });

  it('추천: 저장된 것이 없으면 규칙 기반 1~3개', async () => {
    const rec = await getRecommendations(db, A);
    expect(rec.source).toBe('rules');
    expect(rec.items.length).toBeLessThanOrEqual(3);
    rec.items.forEach((it, i) => expect(it.rank).toBe(i + 1));
  });

  it('키오스크 토큰은 검증을 통과한다', async () => {
    const k = await kioskQrToken(db, SITE);
    const { rows } = await client.query<{ secret: Buffer }>('select secret from qr_sites where id = $1', [SITE]);
    expect(verifyQrToken(rows[0]!.secret, k.site, k.step, k.token, currentStep())).toBe('ok');
    expect(JSON.stringify(k)).not.toContain(rows[0]!.secret.toString('hex'));
  });

  it('같은 기기 세 번째 계정 → 보류 → 운영자가 적립', async () => {
    const step = currentStep();
    const results = [];
    for (const id of others) {
      results.push(await checkin(db, id, { site: SITE, step, token: await token(step), ...NEAR, deviceId: 'itest-shared-device' }));
    }
    const held = results[2]!;
    expect(held.status).toBe('held');
    expect(held.points).toBe(0);

    await setAuthClaims(db, OP);
    const op = await requireOperator(db, OP);
    const holds = await listHolds(db, op, 'itest-anon-secret');
    const expected = anonId(others[2]!, 'itest-anon-secret');
    const item = holds.items.find((h) => h.anonId === expected);
    expect(item).toBeDefined();
    expect(JSON.stringify(holds)).not.toContain(others[2]!);

    const overview = await getOverview(db, op);
    expect(overview.orgId).toBe(ORG);
    expect(overview.pendingHolds).toBeGreaterThanOrEqual(1);

    await decideHold(db, op, item!.id, true);
    const pts = await getPoints(db, others[2]!);
    expect(pts.balance).toBeGreaterThan(0);
    expect(pts.holds[0]?.status).toBe('released');

    expect((await listProposals(db, op, 'pending')).items).toBeInstanceOf(Array);
  });

  it('운영자가 아니면 FORBIDDEN', async () => {
    await expect(requireOperator(db, A)).rejects.toMatchObject({ code: 'FORBIDDEN' });
  });
});
