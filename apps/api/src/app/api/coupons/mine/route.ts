import { requireYouth } from '../../../../server/auth';
import { getPool } from '../../../../server/db';
import { json, preflight, route } from '../../../../server/http';
import { listMyCoupons } from '../../../../server/services/rewards';

export const dynamic = 'force-dynamic';
export const OPTIONS = preflight;

export const GET = route({ name: 'GET /api/coupons/mine' }, async (req) => {
  const db = getPool();
  const { userId } = await requireYouth(req, db);
  return json(await listMyCoupons(db, userId));
});
