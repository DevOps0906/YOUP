import { requireYouth } from '../../../../server/auth';
import { getPool } from '../../../../server/db';
import { json, preflight, readQuery, route } from '../../../../server/http';
import { getAttendanceMonth, MonthQuery } from '../../../../server/services/me';

export const dynamic = 'force-dynamic';
export const OPTIONS = preflight;

export const GET = route({ name: 'GET /api/me/attendance' }, async (req) => {
  const db = getPool();
  const { userId } = await requireYouth(req, db);
  const { month } = readQuery(req, MonthQuery);
  return json(await getAttendanceMonth(db, userId, month));
});
