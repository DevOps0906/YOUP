import { AuthProvider, type AuthConfigResponse } from '@youp/core/contracts';
import { mockAuthEnabled } from '../../../../server/env';
import { json, preflight, route } from '../../../../server/http';

export const dynamic = 'force-dynamic';
export const OPTIONS = preflight;

// 인증 불필요: 화면이 어떤 로그인을 보여 줄지만 알려 준다
export const GET = route({ name: 'GET /api/auth/config' }, async () => {
  const body: AuthConfigResponse = { mode: mockAuthEnabled() ? 'mock' : 'supabase', providers: [...AuthProvider.options] };
  return json(body);
});
