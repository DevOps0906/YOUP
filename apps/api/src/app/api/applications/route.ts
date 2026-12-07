import { ApplyRequest } from '@youp/core/contracts/journey';
import { assertNotDeleted, requireUser, requireYouth } from '../../../server/auth';
import { getPool, withTx } from '../../../server/db';
import { json, preflight, readBody, route } from '../../../server/http';
import { applyToEvent, listApplications } from '../../../server/services/journey';

export const dynamic = 'force-dynamic';
export const OPTIONS = preflight;

export const GET = route({ name: 'GET /api/applications' }, async (req) => {
  const db = getPool();
  const { userId } = await requireYouth(req, db);
  return json(await listApplications(db, userId));
});

// 이미 신청 중이면 ALREADY_APPLIED(409), 취소했던 행사는 다시 신청된다
export const POST = route({ name: 'POST /api/applications', uniqueViolation: 'ALREADY_APPLIED' }, async (req) => {
  const { userId } = await requireUser(req);
  const body = await readBody(req, ApplyRequest);
  const application = await withTx(async (db) => {
    await assertNotDeleted(db, userId);
    return applyToEvent(db, userId, body.eventId);
  });
  return json({ application }, 201);
});
