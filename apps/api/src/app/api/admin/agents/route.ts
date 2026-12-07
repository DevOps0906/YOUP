import { requireOperator, requireUser } from '../../../../server/auth';
import { withUser } from '../../../../server/db';
import { json, preflight, route } from '../../../../server/http';
import { getAdminAgents } from '../../../../server/services/ai';

export const dynamic = 'force-dynamic';
export const OPTIONS = preflight;

/** 에이전트·권한·실행 기록은 개인 정보가 없다 (실행 요약에 개인 값을 넣지 않는 것은 워커 규칙) */
export const GET = route({ name: 'GET /api/admin/agents' }, async (req) => {
  const { userId } = await requireUser(req);
  return json(
    await withUser(userId, async (db) => {
      await requireOperator(db, userId);
      return getAdminAgents(db);
    }),
  );
});
