import { requireOperator, requireUser } from '../../../../server/auth';
import { withUser } from '../../../../server/db';
import { json, preflight, route } from '../../../../server/http';
import { listAdminEvents } from '../../../../server/services/ai';

export const dynamic = 'force-dynamic';
export const OPTIONS = preflight;

export const GET = route({ name: 'GET /api/admin/events' }, async (req) => {
  const { userId } = await requireUser(req);
  return json(await withUser(userId, async (db) => listAdminEvents(db, await requireOperator(db, userId))));
});
