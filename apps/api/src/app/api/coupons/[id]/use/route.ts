import { Uuid } from '@youp/core/contracts';
import { UseCouponRequest } from '@youp/core/contracts/rewards';
import { requireYouth } from '../../../../../server/auth';
import { withTx } from '../../../../../server/db';
import { HttpError } from '../../../../../server/errors';
import { json, parseOr400, preflight, readBody, route } from '../../../../../server/http';
import { useCoupon } from '../../../../../server/services/rewards';

export const dynamic = 'force-dynamic';
export const OPTIONS = preflight;

/** 상점 직원이 PIN을 넣는다. PIN 원문은 로그·응답에 남기지 않는다. */
export const POST = route<{ params: Promise<{ id: string }> }>({ name: 'POST /api/coupons/[id]/use' }, async (req, ctx) => {
  const id = parseOr400(Uuid, (await ctx.params).id);
  const { pin } = await readBody(req, UseCouponRequest);
  // 실패 횟수·잠금 갱신이 커밋된 뒤에 오류로 바꾼다
  const result = await withTx(async (db) => {
    const { userId } = await requireYouth(req, db);
    return useCoupon(db, userId, id, pin);
  });
  if (!result.ok) throw new HttpError(result.code);
  return json(result.body);
});
