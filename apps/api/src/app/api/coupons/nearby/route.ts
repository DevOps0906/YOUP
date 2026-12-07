import { requireYouth } from '../../../../server/auth';
import { getPool } from '../../../../server/db';
import { json, preflight, route } from '../../../../server/http';
import { listNearbyCoupons } from '../../../../server/services/rewards';

export const dynamic = 'force-dynamic';
export const OPTIONS = preflight;

export const GET = route({ name: 'GET /api/coupons/nearby' }, async (req) => {
  const db = getPool();
  const { userId } = await requireYouth(req, db);
  return json(await listNearbyCoupons(db, userId));
});
