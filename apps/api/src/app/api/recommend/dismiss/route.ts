import { DismissRequest } from '@youp/core/contracts/ai';
import { requireYouth } from '../../../../server/auth';
import { getPool, withTx } from '../../../../server/db';
import { json, preflight, readBody, route } from '../../../../server/http';
import { dismissRecommendation } from '../../../../server/services/ai';

export const dynamic = 'force-dynamic';
export const OPTIONS = preflight;

export const POST = route({ name: 'POST /api/recommend/dismiss' }, async (req) => {
  const { userId } = await requireYouth(req, getPool());
  const body = await readBody(req, DismissRequest);
  await withTx((db) => dismissRecommendation(db, userId, { ...body, eventId: body.eventId.toLowerCase() }));
  return json({ ok: true as const });
});
