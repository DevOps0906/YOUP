import { Uuid } from '@youp/core/contracts';
import { requireYouth } from '../../../../server/auth';
import { getPool } from '../../../../server/db';
import { json, parseOr400, preflight, route } from '../../../../server/http';
import { getTravelCost } from '../../../../server/services/journey';

export const dynamic = 'force-dynamic';
export const OPTIONS = preflight;

export const GET = route<{ params: Promise<{ eventId: string }> }>({ name: 'GET /api/travel-cost/[eventId]' }, async (req, ctx) => {
  const db = getPool();
  const { userId } = await requireYouth(req, db);
  const eventId = parseOr400(Uuid, (await ctx.params).eventId);
  return json(await getTravelCost(db, userId, eventId));
});
