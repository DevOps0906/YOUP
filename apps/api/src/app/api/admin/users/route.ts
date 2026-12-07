import { requireOperator, requireUser } from '../../../../server/auth';
import { withUser } from '../../../../server/db';
import { json, preflight, route } from '../../../../server/http';
import { getUsers } from '../../../../server/services/users';

export const dynamic = 'force-dynamic';
export const OPTIONS = preflight;

/** 유저 관리: 기관 운영자 명단 + 청년 회원 익명 명단 (모든 운영자 역할이 읽기 가능) */
export const GET = route({ name: 'GET /api/admin/users' }, async (req) => {
  const { userId } = await requireUser(req);
  return json(await withUser(userId, async (db) => getUsers(db, await requireOperator(db, userId))));
});
