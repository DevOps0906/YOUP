import { z } from 'zod';
import { DecideProposalRequest } from '@youp/core/contracts';
import { DECIDER_ROLES, requireOperator, requireUser } from '../../../../../server/auth';
import { withUser } from '../../../../../server/db';
import { json, parseOr400, preflight, readBody, route } from '../../../../../server/http';
import { decideProposal } from '../../../../../server/services/admin';

export const dynamic = 'force-dynamic';
export const OPTIONS = preflight;

const ProposalId = z.coerce.number().int().positive().max(2_147_483_647);

export const POST = route<{ params: Promise<{ id: string }> }>({ name: 'POST /api/admin/proposals/[id]' }, async (req, ctx) => {
  const { userId } = await requireUser(req);
  const id = parseOr400(ProposalId, (await ctx.params).id);
  const { approve } = await readBody(req, DecideProposalRequest);
  await withUser(userId, async (db) => {
    const op = await requireOperator(db, userId, { roles: DECIDER_ROLES });
    await decideProposal(db, op, id, approve);
  });
  return json({ ok: true as const });
});
