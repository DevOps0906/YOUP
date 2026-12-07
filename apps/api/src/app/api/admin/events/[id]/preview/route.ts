import { Uuid } from '@youp/core/contracts';
import { UpdatePreviewRequest } from '@youp/core/contracts/ai';
import { DECIDER_ROLES, requireOperator, requireUser } from '../../../../../../server/auth';
import { withUser } from '../../../../../../server/db';
import { json, parseOr400, preflight, readBody, route } from '../../../../../../server/http';
import { updateEventPreview } from '../../../../../../server/services/ai';

export const dynamic = 'force-dynamic';
export const OPTIONS = preflight;

export const PATCH = route<{ params: Promise<{ id: string }> }>({ name: 'PATCH /api/admin/events/[id]/preview' }, async (req, ctx) => {
  const { userId } = await requireUser(req);
  const id = parseOr400(Uuid, (await ctx.params).id).toLowerCase();
  const body = await readBody(req, UpdatePreviewRequest);
  const preview = await withUser(userId, async (db) => {
    const op = await requireOperator(db, userId, { roles: DECIDER_ROLES });
    return updateEventPreview(db, op, id, body);
  });
  return json({ preview });
});
