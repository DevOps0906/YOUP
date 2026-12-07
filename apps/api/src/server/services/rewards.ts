import type {
  AdminPointsResponse,
  BudgetSource,
  CouponIssue,
  CouponIssueStatus,
  MyCouponsResponse,
  NearbyCouponsResponse,
  RedeemResponse,
  UseCouponResponse,
} from '@youp/core/contracts/rewards';
import type { ErrorCode } from '@youp/core/contracts';
import type { Operator } from '../auth';
import { iso, type Db } from '../db';
import { anonIdSecret } from '../env';
import { HttpError } from '../errors';
import { isLocked, nextPinState, verifyPin } from '../pin';
import { anonId } from './admin';

/**
 * 명세 10 · 12(포인트·예산).
 * 포인트 차감·쿠폰 번호·잔액 확인은 redeem_coupon()만 한다. 여기서는 금액을 계산하지 않는다.
 * db는 service_role에 해당하므로 청년 행은 반드시 user_id 조건을 직접 건다.
 */

async function balanceOf(db: Db, userId: string): Promise<number> {
  const { rows } = await db.query<{ balance: number }>(
    `select coalesce((select balance from point_balances where user_id = $1), 0)::int as balance`,
    [userId],
  );
  return rows[0]?.balance ?? 0;
}

/** 활성 쿠폰 + 상점. 내 최근 정상 인증 장소에서 가까운 순, 좌표가 없으면 상점 이름순 */
export async function listNearbyCoupons(db: Db, userId: string): Promise<NearbyCouponsResponse> {
  const { rows } = await db.query<{
    coupon_id: string;
    title: string;
    discount_won: number;
    cost_points: number;
    valid_days: number;
    partner_id: string;
    partner_name: string;
    address: string | null;
    distance_m: number | null;
    shortfall: number;
  }>(
    `with me as (
       select coalesce(c.lat, s.lat) as lat, coalesce(c.lng, s.lng) as lng
         from checkins c join qr_sites s on s.id = c.qr_site_id
        where c.user_id = $1 and c.status = 'ok'
        order by c.created_at desc
        limit 1
     ), prof as (
       select org_id from profiles where id = $1
     ), bal as (
       select coalesce((select balance from point_balances where user_id = $1), 0) as balance
     )
     select c.id as coupon_id, c.title, c.discount_won, c.cost_points, c.valid_days,
            p.id as partner_id, p.name as partner_name, v.address,
            case when me.lat is not null and v.lat is not null
                 then round(haversine_m(me.lat, me.lng, v.lat, v.lng))::int end as distance_m,
            greatest(c.cost_points - bal.balance, 0)::int as shortfall
       from coupons c
       cross join bal
       join partners p on p.id = c.partner_id and p.active
       left join venues v on v.id = p.venue_id
       left join me on true
       left join prof on true
      where c.active and (prof.org_id is null or p.org_id = prof.org_id)
      order by distance_m nulls last, p.name, c.cost_points
      limit 50`,
    [userId],
  );
  return {
    balance: await balanceOf(db, userId),
    items: rows.map((r) => ({
      couponId: r.coupon_id,
      title: r.title,
      discountWon: r.discount_won,
      costPoints: r.cost_points,
      validDays: r.valid_days,
      partner: { id: r.partner_id, name: r.partner_name, address: r.address },
      distanceM: r.distance_m,
      shortfall: r.shortfall,
    })),
  };
}

/** 요청 멱등 키 (Idempotency-Key 헤더). 영문·숫자·`-_:.`만, 8~128자 (0003 redeem_coupon 기준) */
export const IDEMPOTENCY_KEY_RE = /^[A-Za-z0-9_:.-]{8,128}$/;

/**
 * 쿠폰 교환. 잔액 부족(P0002)·쿠폰 불가(P0009)·멱등은 DB가 판정한다. db는 트랜잭션이어야 한다.
 * 멱등은 (user_id, key) 기준: 같은 사용자·같은 키면 처음 발급한 번호, 같은 키를 다른 쿠폰에 쓰면 22023(BAD_REQUEST).
 */
export async function redeemCoupon(db: Db, userId: string, couponId: string, idempotencyKey: string): Promise<RedeemResponse> {
  const avail = await db.query<{ org_id: string }>(
    `select p.org_id from coupons c join partners p on p.id = c.partner_id
      where c.id = $1 and c.active and p.active
        and coalesce((select org_id from profiles where id = $2), p.org_id) = p.org_id`,
    [couponId, userId],
  );
  const orgId = avail.rows[0]?.org_id;
  if (!orgId) throw new HttpError('COUPON_UNAVAILABLE');

  const redeemed = await db.query<{ code: string }>(`select redeem_coupon($1, $2, $3) as code`, [userId, couponId, idempotencyKey]);
  const code = redeemed.rows[0]?.code;
  if (!code) throw new Error('redeem_coupon returned no code');

  const issue = await db.query<{ id: string; coupon_id: string; expires_at: Date }>(
    `select id, coupon_id, expires_at from coupon_issues where code = $1 and user_id = $2`,
    [code, userId],
  );
  const row = issue.rows[0];
  if (!row) throw new Error('coupon issue missing');
  // 같은 키를 다른 쿠폰에 다시 쓴 요청
  if (row.coupon_id.toLowerCase() !== couponId.toLowerCase()) throw new HttpError('BAD_REQUEST');
  // 감사 로그에는 청년 ID를 넣지 않는다 (대상 = 발급 건). 같은 키로 다시 온 요청은 한 번만 남긴다.
  await db.query(
    `select write_audit($1, 'system', 'api', 'L0', 'coupon.redeem', 'coupon_issue', $2, 'issued', jsonb_build_object('coupon', $3::text))
      where not exists (select 1 from audit_log where action = 'coupon.redeem' and target_id = $2)`,
    [orgId, row.id, couponId],
  );
  return { issueId: row.id, code, expiresAt: iso(row.expires_at), balance: await balanceOf(db, userId) };
}

type IssueRow = {
  id: string;
  code: string;
  title: string;
  discount_won: number;
  cost_points: number;
  partner_name: string;
  address: string | null;
  issued_at: Date;
  expires_at: Date;
  used_at: Date | null;
  status: CouponIssueStatus;
};

function toIssue(r: IssueRow): CouponIssue {
  return {
    id: r.id,
    code: r.code,
    title: r.title,
    discountWon: r.discount_won,
    costPoints: r.cost_points,
    partnerName: r.partner_name,
    partnerAddress: r.address,
    issuedAt: iso(r.issued_at),
    expiresAt: iso(r.expires_at),
    usedAt: iso(r.used_at),
    status: r.status,
  };
}

export async function listMyCoupons(db: Db, userId: string): Promise<MyCouponsResponse> {
  const { rows } = await db.query<IssueRow>(
    `select ci.id, ci.code, c.title, c.discount_won, c.cost_points, p.name as partner_name, v.address,
            ci.issued_at, ci.expires_at, ci.used_at,
            case when ci.used_at is not null then 'used' when ci.expires_at <= now() then 'expired' else 'active' end as status
       from coupon_issues ci
       join coupons c on c.id = ci.coupon_id
       join partners p on p.id = c.partner_id
       left join venues v on v.id = p.venue_id
      where ci.user_id = $1
      order by ci.issued_at desc
      limit 100`,
    [userId],
  );
  return { items: rows.map(toIssue) };
}

export type UseCouponResult = { ok: true; body: UseCouponResponse } | { ok: false; code: ErrorCode };

/**
 * 상점 PIN으로 사용 처리 (본인 발급 건만). 실패 횟수·잠금은 같은 트랜잭션에서 갱신하므로
 * PIN이 틀려도 오류를 던지지 않고 결과로 돌려준다(던지면 횟수 갱신이 되돌려진다). 호출한 쪽이 커밋 뒤 오류로 바꾼다.
 */
export async function useCoupon(db: Db, userId: string, issueId: string, pin: string): Promise<UseCouponResult> {
  const { rows } = await db.query<{
    used: boolean;
    expired: boolean;
    partner_id: string;
    partner_active: boolean;
    org_id: string;
    pin_hash: string | null;
    pin_failed_count: number;
    pin_locked_until: Date | null;
    now: Date;
  }>(
    `select ci.used_at is not null as used, ci.expires_at <= now() as expired,
            p.id as partner_id, p.active as partner_active, p.org_id, p.pin_hash, p.pin_failed_count, p.pin_locked_until, now() as now
       from coupon_issues ci
       join coupons c on c.id = ci.coupon_id
       join partners p on p.id = c.partner_id
      where ci.id = $1 and ci.user_id = $2
      for update of ci, p`,
    [issueId, userId],
  );
  const row = rows[0];
  if (!row) return { ok: false, code: 'NOT_FOUND' };
  if (row.used || row.expired || !row.partner_active || !row.pin_hash) return { ok: false, code: 'COUPON_UNAVAILABLE' };

  const now = new Date(row.now);
  const state = { failedCount: row.pin_failed_count, lockedUntil: row.pin_locked_until ? new Date(row.pin_locked_until) : null };
  if (isLocked(state, now)) return { ok: false, code: 'PIN_LOCKED' };

  const match = await verifyPin(pin, row.pin_hash);
  const next = nextPinState(state, match, now);
  await db.query(`update partners set pin_failed_count = $2, pin_locked_until = $3 where id = $1`, [
    row.partner_id,
    next.failedCount,
    next.lockedUntil,
  ]);

  if (!match) {
    const locked = next.lockedUntil !== null;
    await db.query(
      `select write_audit($1, 'system', 'api', 'L1', 'coupon.pin_failed', 'partner', $2, $3, '{}'::jsonb)`,
      [row.org_id, row.partner_id, locked ? 'locked' : 'invalid'],
    );
    return { ok: false, code: locked ? 'PIN_LOCKED' : 'PIN_INVALID' };
  }

  const used = await db.query<{ used_at: Date }>(
    `update coupon_issues set used_at = now() where id = $1 and user_id = $2 and used_at is null returning used_at`,
    [issueId, userId],
  );
  const usedAt = used.rows[0]?.used_at;
  if (!usedAt) return { ok: false, code: 'COUPON_UNAVAILABLE' };
  await db.query(
    `select write_audit($1, 'system', 'api', 'L0', 'coupon.use', 'coupon_issue', $2, 'used', jsonb_build_object('partner', $3::text))`,
    [row.org_id, issueId, row.partner_id],
  );
  return { ok: true, body: { usedAt: iso(usedAt) } };
}

// ---------------------------------------------------------------------------
// 콘솔: 포인트·예산
// ---------------------------------------------------------------------------

export interface MonthPointTotals {
  earned: number | null;
  redeemed: number | null;
  earners: number | null;
}

/** 그 달(서울 날짜) 기관 소속 청년의 적립·쿠폰 사용 합계. 관련된 사람이 5명 미만이면 null */
export async function monthPointTotals(db: Db, orgId: string, monthStart: string): Promise<MonthPointTotals> {
  const { rows } = await db.query<MonthPointTotals>(
    `select case when count(distinct l.user_id) filter (where l.amount > 0) < 5 then null
                 else sum(l.amount) filter (where l.amount > 0) end::int as earned,
            case when count(distinct l.user_id) filter (where l.reason = 'coupon_redeem') < 5 then null
                 else -sum(l.amount) filter (where l.reason = 'coupon_redeem') end::int as redeemed,
            k_anon(count(distinct l.user_id) filter (where l.amount > 0))::int as earners
       from points_ledger l join profiles p on p.id = l.user_id
      where p.org_id = $1 and l.local_date >= $2::date and l.local_date < ($2::date + interval '1 month')::date`,
    [orgId, monthStart],
  );
  return rows[0] ?? { earned: null, redeemed: null, earners: null };
}

/**
 * 보조 숨김: 한 열에서 숨긴 칸(null)이 정확히 1개면 다른 칸·합계로 되짚을 수 있으므로
 * 보이는 칸 중 가장 작은 칸도 함께 숨긴다. 숨긴 칸이 0개이거나 2개 이상이면 그대로.
 */
export function suppressComplement(values: readonly (number | null)[]): (number | null)[] {
  const out = [...values];
  if (out.filter((v) => v === null).length !== 1) return out;
  let pick = -1;
  out.forEach((v, i) => {
    if (v !== null && (pick < 0 || v < (out[pick] as number))) pick = i;
  });
  if (pick >= 0) out[pick] = null;
  return out;
}

/** 원장·감사 로그의 청년 표시: HMAC(ANON_ID_SECRET, user_id) 앞 4자리 (보류 익명 ID와 같은 키). 키 없이는 uuid로 되짚을 수 없다 */
export function userTag(userId: string, secret: string): string {
  return `U-${anonId(userId, secret).slice(0, 4).toUpperCase()}`;
}

/** db는 setAuthClaims(운영자) 된 트랜잭션 */
export async function getAdminPoints(db: Db, op: Operator, secret: string = anonIdSecret()): Promise<AdminPointsResponse> {
  const head = await db.query<{ month: string }>(`select date_trunc('month', seoul_today())::date::text as month`);
  const month = head.rows[0]?.month ?? '';

  const rules = await db.query<{ code: string; label: string; amount_min: number; amount_max: number; limit_note: string | null }>(
    `select code, label, amount_min, amount_max, limit_note from point_rules order by amount_max, code`,
  );
  const budgets = await db.query<{ source: BudgetSource; amount_won: number; note: string | null }>(
    `select source, amount_won, note from org_budgets where org_id = $1 and period = $2::date order by source, created_at`,
    [op.orgId, month],
  );
  const partners = await db.query<{ id: string; name: string; issued: number | null; used: number | null }>(
    `select p.id, p.name,
            case when count(distinct ci.user_id) < 5 then null else count(ci.id) end::int as issued,
            case when count(distinct ci.user_id) filter (where ci.used_at is not null) < 5 then null
                 else count(ci.id) filter (where ci.used_at is not null) end::int as used
       from partners p
       left join coupons c on c.partner_id = p.id
       left join coupon_issues ci on ci.coupon_id = c.id
            and ci.issued_at >= ($2::date)::timestamp at time zone 'Asia/Seoul'
            and ci.issued_at < (($2::date + interval '1 month')::date)::timestamp at time zone 'Asia/Seoul'
      where p.org_id = $1
      group by p.id, p.name
      order by p.name`,
    [op.orgId, month],
  );
  // 최근 90일 원장 (기관 소속 청년). user_id는 응답에 넣지 않고 태그로만 바꾼다
  const ledger = await db.query<{ id: number; user_id: string; amount: number; reason: AdminPointsResponse['ledger'][number]['reason']; created_at: Date }>(
    `select l.id::int as id, l.user_id::text as user_id, l.amount, l.reason::text as reason, l.created_at
       from points_ledger l join profiles p on p.id = l.user_id
      where p.org_id = $1 and l.created_at > now() - interval '90 days'
      order by l.created_at desc, l.id desc
      limit 50`,
    [op.orgId],
  );

  const issued = suppressComplement(partners.rows.map((p) => p.issued));
  const used = suppressComplement(partners.rows.map((p) => p.used));
  const budgetRows = budgets.rows.map((b) => ({ source: b.source, amountWon: b.amount_won, note: b.note }));
  return {
    month,
    rules: rules.rows.map((r) => ({ code: r.code, label: r.label, amountMin: r.amount_min, amountMax: r.amount_max, limitNote: r.limit_note })),
    budgets: budgetRows,
    budgetTotalWon: budgetRows.reduce((sum, b) => sum + b.amountWon, 0),
    totals: await monthPointTotals(db, op.orgId, month),
    partners: partners.rows.map((p, i) => ({ id: p.id, name: p.name, issued: issued[i] ?? null, used: used[i] ?? null })),
    ledger: ledger.rows.map((l) => ({ id: l.id, userTag: userTag(l.user_id, secret), amount: l.amount, reason: l.reason, createdAt: iso(l.created_at) })),
  };
}
