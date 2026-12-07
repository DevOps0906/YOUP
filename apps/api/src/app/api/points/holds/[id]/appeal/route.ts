import { Uuid } from '@youp/core/contracts';
import { assertNotDeleted, requireUser } from '../../../../../../server/auth';
import { withTx } from '../../../../../../server/db';
import { json, parseOr400, preflight, route } from '../../../../../../server/http';
import { appealHold } from '../../../../../../server/services/checkin';

export const dynamic = 'force-dynamic';
export const OPTIONS = preflight;

/** 보류 확인 요청 (본인 · 확인 중 · 한 번만) */
export const POST = route<{ params: Promise<{ id: string }> }>({ name: 'POST /api/points/holds/[id]/appeal' }, async (req, ctx) => {
  const { userId } = await requireUser(req);
  const id = parseOr400(Uuid, (await ctx.params).id);
  return json(
    await withTx(async (db) => {
      await assertNotDeleted(db, userId);
      return appealHold(db, userId, id);
    }),
  );
});
