import { Uuid } from '@youp/core/contracts';
import { requireYouth } from '../../../../../server/auth';
import { getPool } from '../../../../../server/db';
import { json, parseOr400, preflight, route } from '../../../../../server/http';
import { getHold } from '../../../../../server/services/checkin';

export const dynamic = 'force-dynamic';
export const OPTIONS = preflight;

/** 적립 확인 중 (본인 보류만) */
export const GET = route<{ params: Promise<{ id: string }> }>({ name: 'GET /api/points/holds/[id]' }, async (req, ctx) => {
  const db = getPool();
  const { userId } = await requireYouth(req, db);
  const id = parseOr400(Uuid, (await ctx.params).id);
  return json(await getHold(db, userId, id));
});
