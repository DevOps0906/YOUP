import { assertNotDeleted, requireUser } from '../../../server/auth';
import { withTx } from '../../../server/db';
import { json, preflight, route } from '../../../server/http';
import { stampAttendance } from '../../../server/services/checkin';

export const dynamic = 'force-dynamic';
export const OPTIONS = preflight;

export const POST = route({ name: 'POST /api/attendance', uniqueViolation: 'ALREADY_ATTENDED' }, async (req) => {
  const { userId } = await requireUser(req);
  return json(
    await withTx(async (db) => {
      await assertNotDeleted(db, userId);
      return stampAttendance(db, userId);
    }),
  );
});
