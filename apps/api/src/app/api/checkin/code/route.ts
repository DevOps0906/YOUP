import { CheckinCodeRequest } from '@youp/core/contracts/checkin-code';
import { assertNotDeleted, requireUser } from '../../../../server/auth';
import { withTx } from '../../../../server/db';
import { json, preflight, readBody, route } from '../../../../server/http';
import { checkinByCode } from '../../../../server/services/checkin';

export const dynamic = 'force-dynamic';
export const OPTIONS = preflight;

/** 현장 6자리 코드 인증 (명세 07 · ADR 0008) */
export const POST = route({ name: 'POST /api/checkin/code', uniqueViolation: 'ALREADY_CHECKED_IN' }, async (req) => {
  const { userId } = await requireUser(req);
  const body = await readBody(req, CheckinCodeRequest);
  return json(
    await withTx(async (db) => {
      await assertNotDeleted(db, userId);
      return checkinByCode(db, userId, body);
    }),
  );
});
