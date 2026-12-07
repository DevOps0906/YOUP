import { SaveMbtiRequest } from '@youp/core/contracts/survey';
import { assertNotDeleted, requireUser } from '../../../server/auth';
import { withTx } from '../../../server/db';
import { json, preflight, readBody, route } from '../../../server/http';
import { saveMbti } from '../../../server/services/survey';

export const dynamic = 'force-dynamic';
export const OPTIONS = preflight;

export const PUT = route({ name: 'PUT /api/mbti' }, async (req) => {
  const { userId } = await requireUser(req);
  const body = await readBody(req, SaveMbtiRequest);
  return json(
    await withTx(async (db) => {
      await assertNotDeleted(db, userId);
      return saveMbti(db, userId, body);
    }),
  );
});
