import { CheckinSitesQuery } from '@youp/core/contracts/checkin-code';
import { requireUser } from '../../../../server/auth';
import { getPool } from '../../../../server/db';
import { json, preflight, readQuery, route } from '../../../../server/http';
import { listCheckinSites } from '../../../../server/services/checkin';

export const dynamic = 'force-dynamic';
export const OPTIONS = preflight;

/** 코드 인증에서 고를 스팟 목록 (id·이름만) */
export const GET = route({ name: 'GET /api/checkin/sites' }, async (req) => {
  const { userId } = await requireUser(req);
  const { eventId } = readQuery(req, CheckinSitesQuery);
  return json(await listCheckinSites(getPool(), userId, eventId));
});
