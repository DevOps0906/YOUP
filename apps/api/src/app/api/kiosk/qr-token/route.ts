import { KioskQrQuery } from '@youp/core/contracts';
import { getPool } from '../../../../server/db';
import { listEnv, readEnv } from '../../../../server/env';
import { HttpError } from '../../../../server/errors';
import { json, preflight, readQuery, route } from '../../../../server/http';
import { isKioskKeyAllowed } from '../../../../server/qr';
import { kioskQrToken } from '../../../../server/services/checkin';

export const dynamic = 'force-dynamic';
export const OPTIONS = preflight;

// 임시 기기 인증: x-kiosk-key가 KIOSK_DEVICE_KEYS 중 하나면 모든 스팟 허용.
// 0002 마이그레이션의 kiosk_devices(기기별 토큰 · 스팟 묶음 · 폐기)가 들어오면 교체한다.
export const GET = route({ name: 'GET /api/kiosk/qr-token' }, async (req) => {
  if (!isKioskKeyAllowed(req.headers.get('x-kiosk-key'), listEnv(readEnv().KIOSK_DEVICE_KEYS))) {
    throw new HttpError('UNAUTHORIZED');
  }
  const { site } = readQuery(req, KioskQrQuery);
  return json(await kioskQrToken(getPool(), site));
});
