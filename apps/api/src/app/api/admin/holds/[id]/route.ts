import { DecideHoldRequest, Uuid } from '@youp/core/contracts';
import { DECIDER_ROLES, requireOperator, requireUser } from '../../../../../server/auth';
import { withUser } from '../../../../../server/db';
import { json, parseOr400, preflight, readBody, route } from '../../../../../server/http';
import { decideHold } from '../../../../../server/services/admin';

export const dynamic = 'force-dynamic';
export const OPTIONS = preflight;

export const POST = route<{ params: Promise<{ id: string }> }>({ name: 'POST /api/admin/holds/[id]' }, async (req, ctx) => {
  const { userId } = await requireUser(req);
  const id = parseOr400(Uuid, (await ctx.params).id);
  const { release } = await readBody(req, DecideHoldRequest);
  await withUser(userId, async (db) => {
    const op = await requireOperator(db, userId, { roles: DECIDER_ROLES });
    await decideHold(db, op, id, release);
  });
  return json({ ok: true as const });
});
