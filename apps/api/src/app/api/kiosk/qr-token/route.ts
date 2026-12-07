import { KioskQrQuery } from '@youp/core/contracts';
import { getPool } from '../../../../server/db';
import { listEnv, readEnv } from '../../../../server/env';
import { HttpError } from '../../../../server/errors';
import { json, preflight, readQuery, route } from '../../../../server/http';
import { kioskQrToken } from '../../../../server/services/checkin';
import { authorizeKiosk } from '../../../../server/services/kiosk';

export const dynamic = 'force-dynamic';
export const OPTIONS = preflight;

// 기기 인증: x-kiosk-key → kiosk_devices(해시). 테이블에 없는 키만 KIOSK_DEVICE_KEYS로 임시 허용(services/kiosk.ts).
// 응답은 KioskQrV2Response(기존 필드 + 6자리 code).
export const GET = route({ name: 'GET /api/kiosk/qr-token' }, async (req) => {
  const { site } = readQuery(req, KioskQrQuery);
  const db = getPool();
  // 환경 변수 키 허용은 개발·시연 전용. 운영(production)에서는 등록된 kiosk_devices만 인정한다.
  const env = readEnv();
  const fallbackKeys = env.NODE_ENV === 'production' ? [] : listEnv(env.KIOSK_DEVICE_KEYS);
  const auth = await authorizeKiosk(db, req.headers.get('x-kiosk-key'), site.toLowerCase(), fallbackKeys);
  if (!auth) throw new HttpError('UNAUTHORIZED');
  return json(await kioskQrToken(db, site));
});
