import { requireOperator, requireUser } from '../../../../server/auth';
import { withUser } from '../../../../server/db';
import { json, preflight, route } from '../../../../server/http';
import { getLadder } from '../../../../server/services/journey';

export const dynamic = 'force-dynamic';
export const OPTIONS = preflight;

// 읽기 전용. 변경은 ‘변경 제안하기’(L3 승인) 안내만
export const GET = route({ name: 'GET /api/admin/ladder' }, async (req) => {
  const { userId } = await requireUser(req);
  return json(await withUser(userId, async (db) => getLadder(db, await requireOperator(db, userId))));
});
