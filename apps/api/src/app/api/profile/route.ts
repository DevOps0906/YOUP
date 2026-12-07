import { UpdateProfileRequest } from '@youp/core/contracts/survey';
import { assertNotDeleted, requireUser, requireYouth } from '../../../server/auth';
import { getPool, withTx } from '../../../server/db';
import { json, preflight, readBody, route } from '../../../server/http';
import { getProfilePrefs, updateProfilePrefs } from '../../../server/services/survey';

export const dynamic = 'force-dynamic';
export const OPTIONS = preflight;

export const GET = route({ name: 'GET /api/profile' }, async (req) => {
  const db = getPool();
  const { userId } = await requireYouth(req, db);
  return json(await getProfilePrefs(db, userId));
});

export const PATCH = route({ name: 'PATCH /api/profile' }, async (req) => {
  const { userId } = await requireUser(req);
  const body = await readBody(req, UpdateProfileRequest);
  return json(
    await withTx(async (db) => {
      await assertNotDeleted(db, userId);
      return updateProfilePrefs(db, userId, body);
    }),
  );
});
