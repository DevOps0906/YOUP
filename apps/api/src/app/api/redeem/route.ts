import { RedeemRequest } from '@youp/core/contracts/rewards';
import { requireYouth } from '../../../server/auth';
import { withTx } from '../../../server/db';
import { json, preflight, readBody, route } from '../../../server/http';
import { redeemCoupon } from '../../../server/services/rewards';

export const dynamic = 'force-dynamic';
export const OPTIONS = preflight;

/** 쿠폰 교환: 차감·발급은 redeem_coupon() (잔액 부족 → INSUFFICIENT_POINTS, 쿠폰 불가 → COUPON_UNAVAILABLE) */
export const POST = route({ name: 'POST /api/redeem' }, async (req) => {
  const { couponId } = await readBody(req, RedeemRequest);
  return json(
    await withTx(async (db) => {
      const { userId } = await requireYouth(req, db);
      return redeemCoupon(db, userId, couponId);
    }),
  );
});
