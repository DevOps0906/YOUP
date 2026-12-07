import { createHash, randomUUID } from 'node:crypto';
import { beforeAll, describe, expect, it } from 'vitest';
import type { Operator } from '../auth';
import { setAuthClaims } from '../db';
import { anonIdSecret } from '../env';
import { mapPgError } from '../errors';
import { memoryDb, memoryTx } from '../memory-db';
import { PIN_MAX_FAILS } from '../pin';
import { exportAudit, getReport, listAudit } from './reports';
import { getAdminPoints, listMyCoupons, listNearbyCoupons, redeemCoupon, useCoupon, userTag } from './rewards';

/**
 * 명세 10·12 수용 기준을 시연용 메모리 DB(PGlite: 마이그레이션 + seed + demo)로 확인한다.
 * 차감은 redeem_coupon()이 실제로 한다.
 */
const ORG = '00000000-0000-0000-0000-0000000000a1';
const NBH_A = '00000000-0000-0000-0000-0000000000b1';
const BOOK_COUPON = '00000000-0000-0000-0000-0000000000f2'; // 3,000P
const BOOK_PARTNER = '00000000-0000-0000-0000-0000000000f1';
const CAFE_COUPON = '00000000-0000-0000-0000-0000000000f4'; // 500P
const KEY = `test-${randomUUID()}`;

async function redeemLedger(userId: string): Promise<number[]> {
  const { rows } = await memoryDb.query<{ amount: number }>(
    `select amount from points_ledger where user_id = $1 and reason = 'coupon_redeem' order by id`,
    [userId],
  );
  return rows.map((x) => x.amount);
}

async function newYouth(): Promise<string> {
  const id = randomUUID();
  await memoryDb.query(`insert into auth.users (id) values ($1)`, [id]);
  await memoryDb.query(
    `insert into profiles (id, nickname, age_band, provider, org_id, neighborhood_id, current_stage)
     values ($1, '테스트', '25-29', 'kakao', $2, $3, 1)`,
    [id, ORG, NBH_A],
  );
  return id;
}

async function errorOf(p: Promise<unknown>): Promise<string | null> {
  try {
    await p;
    return null;
  } catch (err) {
    return mapPgError(err) ?? (err as { code?: string }).code ?? 'unknown';
  }
}

function asOperator<T>(op: Operator, fn: (db: Parameters<Parameters<typeof memoryTx>[0]>[0]) => Promise<T>): Promise<T> {
  return memoryTx(async (db) => {
    await setAuthClaims(db, op.userId);
    return fn(db);
  });
}

describe('쿠폰 · 포인트·예산 · 리포트 · 감사 로그 (메모리 DB)', { timeout: 120_000 }, () => {
  let A: string;
  let B: string;
  let op: Operator;
  let issueId: string;

  beforeAll(async () => {
    A = await newYouth();
    B = await newYouth();
    // 잔액 4,600P (시연 조정)
    await memoryDb.query(`select award_points($1, 4600, 'adjust', 'test', 'seed', $2)`, [A, `test-adjust:${A}`]);
    const opId = randomUUID();
    await memoryDb.query(`insert into auth.users (id) values ($1)`, [opId]);
    await memoryDb.query(`insert into org_members (org_id, user_id, role) values ($1, $2, 'manager')`, [ORG, opId]);
    op = { userId: opId, orgId: ORG, role: 'manager' };
  }, 120_000);

  it('주변 쿠폰: 활성 쿠폰 + 상점, 인증 기록이 없으면 거리 null · 이름순', async () => {
    const res = await listNearbyCoupons(memoryDb, A);
    expect(res.balance).toBe(4600);
    expect(res.items.length).toBeGreaterThanOrEqual(3);
    expect(res.items.every((i) => i.distanceM === null)).toBe(true);
    const names = res.items.map((i) => i.partner.name);
    expect([...names].sort()).toEqual(names);
  });

  it('4,600P 청년이 3,000P 쿠폰 교환 → 원장 −3,000 · 번호 · 30일 유효', async () => {
    const r = await memoryTx((db) => redeemCoupon(db, A, BOOK_COUPON, KEY));
    issueId = r.issueId;
    expect(r.code).toMatch(/^YP-[0-9A-F]{4}-[0-9A-F]{4}$/);
    expect(r.balance).toBe(1600);
    const days = (new Date(r.expiresAt).getTime() - Date.now()) / 86_400_000;
    expect(days).toBeGreaterThan(29.9);
    expect(days).toBeLessThanOrEqual(30);
    expect(await redeemLedger(A)).toEqual([-3000]);
  });

  it('같은 키로 2번 → 같은 번호 · 차감 1번 · 감사 로그 1줄, 같은 키를 다른 쿠폰에 쓰면 BAD_REQUEST', async () => {
    const again = await memoryTx((db) => redeemCoupon(db, A, BOOK_COUPON, KEY));
    expect(again.issueId).toBe(issueId);
    expect(again.balance).toBe(1600);
    expect(await redeemLedger(A)).toEqual([-3000]);
    const issues = await memoryDb.query(`select 1 from coupon_issues where user_id = $1`, [A]);
    expect(issues.rowCount).toBe(1);
    const audits = await memoryDb.query(`select 1 from audit_log where action = 'coupon.redeem' and target_id = $1`, [issueId]);
    expect(audits.rowCount).toBe(1);
    expect(await errorOf(memoryTx((db) => redeemCoupon(db, A, CAFE_COUPON, KEY)))).toBe('BAD_REQUEST');
    // 다른 사람이 같은 키를 써도 섞이지 않는다 (잔액 0 → 부족)
    expect(await errorOf(memoryTx((db) => redeemCoupon(db, B, BOOK_COUPON, KEY)))).toBe('INSUFFICIENT_POINTS');
  });

  it('잔액 부족이면 INSUFFICIENT_POINTS, 원장·잔액 그대로', async () => {
    expect(await errorOf(memoryTx((db) => redeemCoupon(db, A, BOOK_COUPON, randomUUID())))).toBe('INSUFFICIENT_POINTS');
    const after = await listNearbyCoupons(memoryDb, A);
    expect(after.balance).toBe(1600);
    expect(after.items.find((i) => i.couponId === BOOK_COUPON)?.shortfall).toBe(1400);
    expect(await errorOf(memoryTx((db) => redeemCoupon(db, A, randomUUID(), randomUUID())))).toBe('COUPON_UNAVAILABLE');
  });

  it('내 쿠폰 목록', async () => {
    const mine = await listMyCoupons(memoryDb, A);
    expect(mine.items).toHaveLength(1);
    expect(mine.items[0]).toMatchObject({ id: issueId, status: 'active', usedAt: null, costPoints: 3000 });
  });

  it('다른 사람 쿠폰은 사용 처리 불가(NOT_FOUND)', async () => {
    expect(await memoryTx((db) => useCoupon(db, B, issueId, '1234'))).toEqual({ ok: false, code: 'NOT_FOUND' });
  });

  it(`PIN ${PIN_MAX_FAILS}번 틀리면 잠금 → 맞는 PIN도 거절, 잠금이 풀리면 사용 처리 · 다시 못 씀`, async () => {
    for (let i = 1; i < PIN_MAX_FAILS; i++) {
      expect(await memoryTx((db) => useCoupon(db, A, issueId, '0000'))).toEqual({ ok: false, code: 'PIN_INVALID' });
    }
    expect(await memoryTx((db) => useCoupon(db, A, issueId, '0000'))).toEqual({ ok: false, code: 'PIN_LOCKED' });
    expect(await memoryTx((db) => useCoupon(db, A, issueId, '1234'))).toEqual({ ok: false, code: 'PIN_LOCKED' });
    const locked = await memoryDb.query<{ locked: boolean }>(`select pin_locked_until > now() as locked from partners where id = $1`, [BOOK_PARTNER]);
    expect(locked.rows[0]?.locked).toBe(true);

    await memoryDb.query(`update partners set pin_locked_until = now() - interval '1 second' where id = $1`, [BOOK_PARTNER]);
    const ok = await memoryTx((db) => useCoupon(db, A, issueId, '1234'));
    expect(ok.ok).toBe(true);
    const used = await memoryDb.query<{ used: boolean }>(`select used_at is not null as used from coupon_issues where id = $1`, [issueId]);
    expect(used.rows[0]?.used).toBe(true);
    expect(await memoryTx((db) => useCoupon(db, A, issueId, '1234'))).toEqual({ ok: false, code: 'COUPON_UNAVAILABLE' });
    expect((await listMyCoupons(memoryDb, A)).items[0]?.status).toBe('used');
  });

  it('콘솔 포인트·예산: 규칙 · 재원 3행 · 익명 원장 U-XXXX · 개인 ID 없음', async () => {
    const res = await asOperator(op, (db) => getAdminPoints(db, op));
    expect(res.rules.length).toBeGreaterThan(5);
    expect(res.budgets).toHaveLength(3);
    expect(res.budgetTotalWon).toBe(2_000_000);
    expect(res.totals.earned).not.toBeNull();
    expect(res.ledger.length).toBeGreaterThan(0);
    expect(res.ledger.every((l) => /^U-[0-9A-F]{4}$/.test(l.userTag))).toBe(true);
    // 태그는 HMAC(ANON_ID_SECRET) — 솔트 없는 md5 앞 4자리가 아니다
    const tags = new Set(res.ledger.map((l) => l.userTag));
    expect(tags.has(userTag(A, anonIdSecret()))).toBe(true);
    const md5 = createHash('md5').update(A).digest('hex').slice(0, 4).toUpperCase();
    if (userTag(A, anonIdSecret()) !== `U-${md5}`) expect(tags.has(`U-${md5}`)).toBe(false);
    const text = JSON.stringify(res);
    expect(text).not.toContain(A);
    expect(text).not.toContain('00000000-0000-0000-0000-000000000101');
  });

  it('리포트: 단계 5칸 · 측정 ③은 null + 이유 · 문장 초안', async () => {
    const month = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul' }).format(new Date()).slice(0, 7);
    const res = await asOperator(op, (db) => getReport(db, op, month));
    expect(res.month).toBe(month);
    expect(res.stages.map((s) => s.stage)).toEqual([0, 1, 2, 3, 4]);
    expect(res.measures.afterReward.ratePct).toBeNull();
    expect(res.measures.afterReward.unavailableReason).toBeTruthy();
    expect(res.funnel).toHaveLength(4);
    expect(res.draft.length).toBeGreaterThan(2);
    expect(await errorOf(asOperator(op, (db) => getReport(db, op, '2026-13')))).toBe('BAD_REQUEST');
  });

  it('감사 로그: AI · L2 거르기, 페이지 50행, CSV 내보내기도 기록', async () => {
    const page = await asOperator(op, (db) => listAudit(db, op, { actor: 'agent', level: 'L2' }, 1));
    expect(page.total).toBeGreaterThanOrEqual(2);
    expect(page.items.every((i) => i.actorType === 'agent' && i.level === 'L2')).toBe(true);
    expect(page.pageSize).toBe(50);

    const csv = await asOperator(op, (db) => exportAudit(db, op, { actor: 'agent', level: 'L2' }));
    expect(csv.startsWith('\uFEFF시각(서울),주체 유형')).toBe(true);
    expect(csv.trim().split('\r\n')).toHaveLength(page.total + 1);

    const after = await asOperator(op, (db) => listAudit(db, op, { actor: 'operator', level: 'all', q: 'audit.export' }, 1));
    expect(after.total).toBe(1);
    expect(after.items[0]?.actorId).toBe(op.userId);
  });
});
