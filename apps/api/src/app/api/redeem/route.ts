import { randomUUID } from 'node:crypto';
import { RedeemRequest } from '@youp/core/contracts/rewards';
import { requireYouth } from '../../../server/auth';
import { withTx } from '../../../server/db';
import { HttpError } from '../../../server/errors';
import { json, preflight, readBody, route } from '../../../server/http';
import { IDEMPOTENCY_KEY_RE, redeemCoupon } from '../../../server/services/rewards';

export const dynamic = 'force-dynamic';
export const OPTIONS = preflight;

/**
 * 쿠폰 교환: 차감·발급·멱등은 redeem_coupon(user, coupon, key) (잔액 부족 → INSUFFICIENT_POINTS, 쿠폰 불가 → COUPON_UNAVAILABLE).
 * `Idempotency-Key` 헤더가 있으면 같은 키의 재요청은 처음 발급한 쿠폰을 돌려준다. 없으면 서버가 만든다(재시도 보호 없음).
 */
export const POST = route({ name: 'POST /api/redeem' }, async (req) => {
  const header = req.headers.get('idempotency-key');
  if (header !== null && !IDEMPOTENCY_KEY_RE.test(header)) throw new HttpError('BAD_REQUEST');
  const key = header ?? randomUUID();
  const { couponId } = await readBody(req, RedeemRequest);
  return json(
    await withTx(async (db) => {
      const { userId } = await requireYouth(req, db);
      return redeemCoupon(db, userId, couponId, key);
    }),
  );
});
