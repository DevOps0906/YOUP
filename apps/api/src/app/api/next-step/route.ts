import { requireYouth } from '../../../server/auth';
import { getPool } from '../../../server/db';
import { json, preflight, route } from '../../../server/http';
import { getNextStep } from '../../../server/services/journey';

export const dynamic = 'force-dynamic';
export const OPTIONS = preflight;

export const GET = route({ name: 'GET /api/next-step' }, async (req) => {
  const db = getPool();
  const { userId } = await requireYouth(req, db);
  return json(await getNextStep(db, userId));
});
