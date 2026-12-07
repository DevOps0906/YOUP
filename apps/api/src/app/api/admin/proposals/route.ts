import { z } from 'zod';
import { ProposalItem } from '@youp/core/contracts';
import { requireOperator, requireUser } from '../../../../server/auth';
import { withUser } from '../../../../server/db';
import { json, preflight, readQuery, route } from '../../../../server/http';
import { listProposals } from '../../../../server/services/admin';

export const dynamic = 'force-dynamic';
export const OPTIONS = preflight;

const ProposalsQuery = z.object({ status: ProposalItem.shape.status.default('pending') });

export const GET = route({ name: 'GET /api/admin/proposals' }, async (req) => {
  const { userId } = await requireUser(req);
  const { status } = readQuery(req, ProposalsQuery);
  return json(await withUser(userId, async (db) => listProposals(db, await requireOperator(db, userId), status)));
});
