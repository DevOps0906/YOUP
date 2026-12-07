import { randomUUID } from 'node:crypto';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { currentStep } from '@youp/core/domain';
import { mapPgError } from '../errors';
import { memoryDb, memoryTx } from '../memory-db';
import { siteCode } from '../qr';
import {
  appealHold,
  checkinByCode,
  getHold,
  kioskQrToken,
  listCheckinSites,
  resetCodeFailures,
  stampAttendance,
} from './checkin';
import { authorizeKiosk } from './kiosk';

/**
 * 명세 07 · ADR 0008을 시연용 메모리 DB(PGlite: 마이그레이션 0001·0002 + seed + demo)로 확인한다.
 * do_checkin_code · stamp_attendance · point_holds가 실제로 돈다.
 */
const ORG = '00000000-0000-0000-0000-0000000000a1';
const NBH = '00000000-0000-0000-0000-0000000000b1';
const SITE = '00000000-0000-0000-0000-0000000000e1';
const EVENT = '00000000-0000-0000-0000-0000000000d1';

async function newYouth(): Promise<string> {
  const id = randomUUID();
  await memoryDb.query(`insert into auth.users (id) values ($1)`, [id]);
  await memoryDb.query(
    `insert into profiles (id, nickname, age_band, provider, org_id, neighborhood_id, current_stage)
     values ($1, '테스트', '25-29', 'kakao', $2, $3, 1)`,
    [id, ORG, NBH],
  );
  return id;
}

async function code(): Promise<string> {
  const { rows } = await memoryDb.query<{ secret: Buffer }>(`select secret from qr_sites where id = $1`, [SITE]);
  return siteCode(rows[0]!.secret, SITE, currentStep());
}

async function errorOf(p: Promise<unknown>): Promise<string | null> {
  try {
    await p;
    return 'resolved';
  } catch (e) {
    const c = (e as { code?: unknown }).code;
    if (typeof c === 'string' && /^[A-Z_]+$/.test(c)) return c;
    return mapPgError(e, { uniqueViolation: 'ALREADY_CHECKED_IN' });
  }
}

describe('현장 코드 인증 · 보류 확인 요청 (메모리 DB)', { timeout: 120_000 }, () => {
  beforeAll(async () => {
    await memoryDb.query('select 1');
  });
  afterEach(() => resetCodeFailures());

  it('맞는 코드 → method=code 인증 + 원장 적립, 같은 날 다시 하면 ALREADY_CHECKED_IN', async () => {
    const A = await newYouth();
    const device = `code-test-${randomUUID()}`;
    const c1 = await code();
    const res = await memoryTx((db) => checkinByCode(db, A, { site: SITE, code: c1, deviceId: device }));
    expect(res.status).toBe('ok');
    expect(res.eventId).toBe(EVENT);
    const { rows } = await memoryDb.query<{ method: string; distance_m: number | null; sum: number }>(
      `select c.method, c.distance_m,
              (select coalesce(sum(amount),0)::int from points_ledger l where l.ref_type = 'checkin' and l.ref_id = c.id::text) as sum
         from checkins c where c.id = $1`,
      [res.checkinId],
    );
    expect(rows[0]).toMatchObject({ method: 'code', distance_m: null });
    expect(res.points).toBe(rows[0]!.sum);
    expect(res.points).toBeGreaterThan(0);

    const c2 = await code();
    const again = await errorOf(memoryTx((db) => checkinByCode(db, A, { site: SITE, code: c2, deviceId: device })));
    expect(again).toBe('ALREADY_CHECKED_IN');

    const att = await memoryTx((db) => stampAttendance(db, A));
    expect(att).toMatchObject({ pendingPoints: 0, capReached: false });
    expect(att.points).toBeGreaterThan(0);
  });

  it('틀린 코드 → CODE_INVALID, 인증 행 없음', async () => {
    const A = await newYouth();
    const right = await code();
    const wrong = String((Number(right) + 500_000) % 1_000_000).padStart(6, '0');
    expect(await errorOf(memoryTx((db) => checkinByCode(db, A, { site: SITE, code: wrong, deviceId: 'device-wrong-1' })))).toBe('CODE_INVALID');
    const { rows } = await memoryDb.query(`select 1 from checkins where user_id = $1`, [A]);
    expect(rows).toHaveLength(0);
  });

  it('같은 기기 세 번째 계정 → 보류 · 출석은 찍히고 pendingPoints · 확인 요청은 본인만 한 번', async () => {
    const device = `shared-${randomUUID()}`;
    const users = [await newYouth(), await newYouth(), await newYouth()];
    for (const u of users.slice(0, 2)) {
      const c = await code();
      const r = await memoryTx((db) => checkinByCode(db, u, { site: SITE, code: c, deviceId: device }));
      expect(r.status).toBe('ok');
    }
    const C = users[2]!;
    const c3 = await code();
    const held = await memoryTx((db) => checkinByCode(db, C, { site: SITE, code: c3, deviceId: device }));
    expect(held).toMatchObject({ status: 'held', points: 0 });

    const hold = await memoryDb.query<{ id: string; amount: number }>(`select id, amount from point_holds where checkin_id = $1`, [held.checkinId]);
    const holdId = hold.rows[0]!.id;
    const amountBefore = hold.rows[0]!.amount;

    const att = await memoryTx((db) => stampAttendance(db, C));
    expect(att.points).toBe(0);
    expect(att.capReached).toBe(false);
    const after = await memoryDb.query<{ amount: number }>(`select amount from point_holds where id = $1`, [holdId]);
    expect(att.pendingPoints).toBe(after.rows[0]!.amount - amountBefore);
    expect(att.pendingPoints).toBeGreaterThan(0);

    const detail = await getHold(memoryDb, C, holdId);
    expect(detail).toMatchObject({ id: holdId, status: 'held', amount: after.rows[0]!.amount, appealedAt: null });
    expect(await errorOf(getHold(memoryDb, users[0]!, holdId))).toBe('NOT_FOUND');

    expect(await errorOf(memoryTx((db) => appealHold(db, users[0]!, holdId)))).toBe('NOT_FOUND');
    const appealed = await memoryTx((db) => appealHold(db, C, holdId));
    expect(appealed.appealedAt).toBeTruthy();
    expect(await errorOf(memoryTx((db) => appealHold(db, C, holdId)))).toBe('ALREADY_SUBMITTED');
    const audit = await memoryDb.query(`select 1 from audit_log where action = 'points.hold_appeal' and target_id = $1`, [holdId]);
    expect(audit.rows).toHaveLength(1);
  });

  it('키오스크: 등록 기기(demo-kiosk) → 6자리 코드 포함 V2, last_seen_at 갱신', async () => {
    await expect(authorizeKiosk(memoryDb, 'demo-kiosk', SITE, [])).resolves.toBe('device');
    await expect(authorizeKiosk(memoryDb, 'not-registered', SITE, [])).resolves.toBeNull();
    const seen = await memoryDb.query<{ last_seen_at: Date | null }>(`select last_seen_at from kiosk_devices where label = '시연 태블릿 1'`);
    expect(seen.rows[0]?.last_seen_at).not.toBeNull();
    const qr = await kioskQrToken(memoryDb, SITE);
    expect(qr.code).toMatch(/^\d{6}$/);
    expect(qr.code).toBe(await code());
  });

  it('스팟 목록: published 행사의 active 스팟 id·이름만', async () => {
    const A = await newYouth();
    const { sites } = await listCheckinSites(memoryDb, A, EVENT);
    expect(sites).toContainEqual(expect.objectContaining({ id: SITE, eventId: EVENT }));
    expect(Object.keys(sites[0]!).sort()).toEqual(['eventId', 'eventTitle', 'id', 'label']);
  });
});

