import type { Db } from '../db';
import { hashKioskKey, isKioskKeyAllowed } from '../qr';

export type KioskAuth = 'device' | 'fallback' | null;

/**
 * 현장 QR 화면 기기 인증 (명세 07 · 0002 kiosk_devices).
 * x-kiosk-key → sha256 hex → kiosk_devices.token_hash. 활성 기기이고
 * qr_site_id가 그 스팟이거나(null이면) 같은 기관의 스팟일 때만 허용하고 last_seen_at을 갱신한다.
 * 등록됐지만 꺼졌거나 다른 스팟 기기면 대체 경로 없이 거절한다.
 */
export async function authorizeKiosk(db: Db, key: string | null, site: string, fallbackKeys: readonly string[]): Promise<KioskAuth> {
  if (!key) return null;
  const { rows } = await db.query<{ id: string; allowed: boolean }>(
    `select d.id,
            coalesce(d.active and (d.qr_site_id = $2::uuid or (d.qr_site_id is null and d.org_id = (
              select e.org_id from qr_sites s join events e on e.id = s.event_id where s.id = $2::uuid))), false) as allowed
       from kiosk_devices d
      where d.token_hash = $1`,
    [hashKioskKey(key), site],
  );
  const device = rows[0];
  if (device) {
    if (!device.allowed) return null;
    await db.query(`update kiosk_devices set last_seen_at = now() where id = $1`, [device.id]);
    return 'device';
  }
  // 개발·시연 전용: 테이블에 없는 키는 KIOSK_DEVICE_KEYS로 허용. 호출하는 경로가 운영(production)에서는 빈 목록을 넘긴다.
  return isKioskKeyAllowed(key, fallbackKeys) ? 'fallback' : null;
}
