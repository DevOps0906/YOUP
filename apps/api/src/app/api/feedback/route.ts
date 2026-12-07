import { FeedbackRequest } from '@youp/core/contracts';
import { assertNotDeleted, requireUser } from '../../../server/auth';
import { withTx } from '../../../server/db';
import { json, preflight, readBody, route } from '../../../server/http';
import { submitFeedback } from '../../../server/services/checkin';

export const dynamic = 'force-dynamic';
export const OPTIONS = preflight;

// 같은 인증에 두 번째 응답은 feedback.checkin_id unique 위반 → ALREADY_SUBMITTED(409)
export const POST = route({ name: 'POST /api/feedback', uniqueViolation: 'ALREADY_SUBMITTED' }, async (req) => {
  const { userId } = await requireUser(req);
  const body = await readBody(req, FeedbackRequest);
  return json(
    await withTx(async (db) => {
      await assertNotDeleted(db, userId);
      return submitFeedback(db, userId, body);
    }),
  );
});
