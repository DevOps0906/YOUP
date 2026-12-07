import { AuditQuery } from '@youp/core/contracts/rewards';
import { requireOperator, requireUser } from '../../../../server/auth';
import { withUser } from '../../../../server/db';
import { json, preflight, readQuery, route } from '../../../../server/http';
import { listAudit } from '../../../../server/services/reports';

export const dynamic = 'force-dynamic';
export const OPTIONS = preflight;

/** 읽기 전용 (audit_log는 트리거로 수정·삭제 불가) */
export const GET = route({ name: 'GET /api/admin/audit' }, async (req) => {
  const { userId } = await requireUser(req);
  const { page, actor, level, q } = readQuery(req, AuditQuery);
  return json(await withUser(userId, async (db) => listAudit(db, await requireOperator(db, userId), { actor, level, q }, page)));
});
