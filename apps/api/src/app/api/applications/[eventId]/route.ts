import { Uuid } from '@youp/core/contracts';
import { ApplicationPatchRequest } from '@youp/core/contracts/journey';
import { assertNotDeleted, requireUser } from '../../../../server/auth';
import { withTx } from '../../../../server/db';
import { json, parseOr400, preflight, readBody, route } from '../../../../server/http';
import { cancelApplication } from '../../../../server/services/journey';

export const dynamic = 'force-dynamic';

/** 공용 preflight는 GET·POST만 알리므로 이 경로에서 PATCH를 더한다 */
export function OPTIONS(req: Request): Response {
  const res = preflight(req);
  if (res.headers.has('access-control-allow-origin')) res.headers.set('access-control-allow-methods', 'GET, POST, PATCH, OPTIONS');
  return res;
}

// 취소만 지원. 신청 중이 아니면 NOT_APPLIED(409)
export const PATCH = route<{ params: Promise<{ eventId: string }> }>({ name: 'PATCH /api/applications/[eventId]' }, async (req, ctx) => {
  const { userId } = await requireUser(req);
  const eventId = parseOr400(Uuid, (await ctx.params).eventId);
  await readBody(req, ApplicationPatchRequest);
  const application = await withTx(async (db) => {
    await assertNotDeleted(db, userId);
    return cancelApplication(db, userId, eventId);
  });
  return json({ application });
});
