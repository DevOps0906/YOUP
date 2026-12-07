import { CheckinRequest } from '@youp/core/contracts';
import { assertNotDeleted, requireUser } from '../../../server/auth';
import { withTx } from '../../../server/db';
import { json, preflight, readBody, route } from '../../../server/http';
import { checkin } from '../../../server/services/checkin';

export const dynamic = 'force-dynamic';
export const OPTIONS = preflight;

export const POST = route({ name: 'POST /api/checkin', uniqueViolation: 'ALREADY_CHECKED_IN' }, async (req) => {
  const { userId } = await requireUser(req);
  const body = await readBody(req, CheckinRequest);
  return json(
    await withTx(async (db) => {
      await assertNotDeleted(db, userId);
      return checkin(db, userId, body);
    }),
  );
});
