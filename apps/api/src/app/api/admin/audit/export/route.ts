import { AuditQuery } from '@youp/core/contracts/rewards';
import { requireOperator, requireUser } from '../../../../../server/auth';
import { withUser } from '../../../../../server/db';
import { preflight, readQuery, route } from '../../../../../server/http';
import { exportAudit } from '../../../../../server/services/reports';

export const dynamic = 'force-dynamic';
export const OPTIONS = preflight;

/** 감사 로그 CSV (기관 범위, UTF-8 BOM). 목록과 같은 거르기(actor·level·q) */
export const GET = route({ name: 'GET /api/admin/audit/export' }, async (req) => {
  const { userId } = await requireUser(req);
  const { actor, level, q } = readQuery(req, AuditQuery);
  const csv = await withUser(userId, async (db) => exportAudit(db, await requireOperator(db, userId), { actor, level, q }));
  const day = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul' }).format(new Date()).replaceAll('-', '');
  return new Response(csv, {
    status: 200,
    headers: {
      'content-type': 'text/csv; charset=utf-8',
      'content-disposition': `attachment; filename="youp-audit-${day}.csv"`,
      'cache-control': 'no-store',
    },
  });
});
