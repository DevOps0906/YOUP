import { ReportQuery } from '@youp/core/contracts/rewards';
import { requireOperator, requireUser } from '../../../../server/auth';
import { withUser } from '../../../../server/db';
import { json, preflight, readQuery, route } from '../../../../server/http';
import { getReport } from '../../../../server/services/reports';

export const dynamic = 'force-dynamic';
export const OPTIONS = preflight;

export const GET = route({ name: 'GET /api/admin/reports' }, async (req) => {
  const { userId } = await requireUser(req);
  const { month } = readQuery(req, ReportQuery);
  return json(await withUser(userId, async (db) => getReport(db, await requireOperator(db, userId), month)));
});
