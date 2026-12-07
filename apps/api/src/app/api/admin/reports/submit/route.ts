import { SubmitReportRequest } from '@youp/core/contracts/rewards';
import { DECIDER_ROLES, requireOperator, requireUser } from '../../../../../server/auth';
import { withUser } from '../../../../../server/db';
import { json, preflight, readBody, route } from '../../../../../server/http';
import { submitReport } from '../../../../../server/services/reports';

export const dynamic = 'force-dynamic';
export const OPTIONS = preflight;

/** 명세 12 수용 기준 2: ‘승인하고 기관에 제출’ → L2 승인 기록 (PDF는 콘솔 인쇄 화면) */
export const POST = route({ name: 'POST /api/admin/reports/submit' }, async (req) => {
  const { userId } = await requireUser(req);
  const { month } = await readBody(req, SubmitReportRequest);
  return json(
    await withUser(userId, async (db) => submitReport(db, await requireOperator(db, userId, { roles: DECIDER_ROLES }), month)),
  );
});
