import { RecommendWhyQuery } from '@youp/core/contracts/ai';
import { requireYouth } from '../../../../server/auth';
import { getPool } from '../../../../server/db';
import { json, preflight, readQuery, route } from '../../../../server/http';
import { getRecommendWhy } from '../../../../server/services/ai';

export const dynamic = 'force-dynamic';
export const OPTIONS = preflight;

export const GET = route({ name: 'GET /api/recommend/why' }, async (req) => {
  const db = getPool();
  const { userId } = await requireYouth(req, db);
  const { id } = readQuery(req, RecommendWhyQuery);
  return json(await getRecommendWhy(db, userId, id.toLowerCase()));
});
