import { requireOperator, requireUser } from '../../../../server/auth';
import { withUser } from '../../../../server/db';
import { json, preflight, route } from '../../../../server/http';
import { getAdminSurveys } from '../../../../server/services/survey';

export const dynamic = 'force-dynamic';
export const OPTIONS = preflight;

export const GET = route({ name: 'GET /api/admin/surveys' }, async (req) => {
  const { userId } = await requireUser(req);
  return json(await withUser(userId, async (db) => getAdminSurveys(db, await requireOperator(db, userId))));
});
