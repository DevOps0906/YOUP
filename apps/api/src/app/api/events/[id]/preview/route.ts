import { Uuid } from '@youp/core/contracts';
import { requireYouth } from '../../../../../server/auth';
import { getPool } from '../../../../../server/db';
import { json, parseOr400, preflight, route } from '../../../../../server/http';
import { getEventPreview } from '../../../../../server/services/events';

export const dynamic = 'force-dynamic';
export const OPTIONS = preflight;

export const GET = route<{ params: Promise<{ id: string }> }>({ name: 'GET /api/events/[id]/preview' }, async (req, ctx) => {
  const db = getPool();
  const { userId } = await requireYouth(req, db);
  const id = parseOr400(Uuid, (await ctx.params).id);
  return json(await getEventPreview(db, userId, id));
});
