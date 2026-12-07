import { MockOperatorLoginRequest } from '@youp/core/contracts';
import { withTx } from '../../../../../server/db';
import { mockAuthEnabled, requireEnv } from '../../../../../server/env';
import { HttpError } from '../../../../../server/errors';
import { json, preflight, readBody, route } from '../../../../../server/http';
import { mockOperatorLogin } from '../../../../../server/services/mock-auth';

export const dynamic = 'force-dynamic';
export const OPTIONS = preflight;

// 테스트용 mock 로그인(운영자). 꺼져 있으면 경로가 없는 것처럼 404
export const POST = route({ name: 'POST /api/auth/mock/operator' }, async (req) => {
  if (!mockAuthEnabled()) throw new HttpError('NOT_FOUND');
  const body = await readBody(req, MockOperatorLoginRequest);
  const secret = requireEnv('SUPABASE_JWT_SECRET');
  return json(await withTx((db) => mockOperatorLogin(db, body, secret)));
});
