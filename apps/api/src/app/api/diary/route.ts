import { DiaryQuery } from '@youp/core/contracts/journey';
import { requireYouth } from '../../../server/auth';
import { getPool } from '../../../server/db';
import { json, parseOr400, preflight, readQuery, route } from '../../../server/http';
import { getDiary } from '../../../server/services/journey';
import { MonthQuery } from '../../../server/services/me';

export const dynamic = 'force-dynamic';
export const OPTIONS = preflight;

export const GET = route({ name: 'GET /api/diary' }, async (req) => {
  const db = getPool();
  const { userId } = await requireYouth(req, db);
  const { month } = readQuery(req, DiaryQuery);
  if (month !== undefined) parseOr400(MonthQuery, { month });
  return json(await getDiary(db, userId, month));
});
