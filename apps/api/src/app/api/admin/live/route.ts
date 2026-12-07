import { requireOperator, requireUser } from '../../../../server/auth';
import { withUser } from '../../../../server/db';
import { HttpError } from '../../../../server/errors';
import { preflight, route } from '../../../../server/http';
import { getLiveBus, liveStream, reserveStream } from '../../../../server/live';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';
export const OPTIONS = preflight;

/**
 * GET /api/admin/live — 콘솔 현황 실시간(SSE, ADR 0009). 운영자(모든 역할)만, 자기 기관 변경만.
 * `event: ready` 다음 `event: change` + AdminLiveEvent. 5분마다 서버가 닫고 클라이언트가 다시 연다.
 */
export const GET = route({ name: 'GET /api/admin/live' }, async (req) => {
  const { userId } = await requireUser(req);
  const op = await withUser(userId, (db) => requireOperator(db, userId));
  const release = reserveStream(userId);
  if (!release) throw new HttpError('RATE_LIMITED');
  const body = liveStream(getLiveBus(), op.orgId, req.signal, release);
  return new Response(body, {
    status: 200,
    headers: {
      'content-type': 'text/event-stream; charset=utf-8',
      'cache-control': 'no-store, no-transform',
      connection: 'keep-alive',
      'x-accel-buffering': 'no',
    },
  });
});
