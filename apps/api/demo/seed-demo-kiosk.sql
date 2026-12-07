-- 시연용 현장 QR 기기 (DB_MODE=memory 에서만, seed-demo.sql 다음) — 명세 07 · 0002 kiosk_devices
-- 기기 키 'demo-kiosk'의 sha256 hex만 넣는다(원문 저장 금지). qr_site_id null = 기관 a1의 모든 스팟.
insert into kiosk_devices (org_id, label, token_hash, qr_site_id) values
 ('00000000-0000-0000-0000-0000000000a1', '시연 태블릿 1',
  '49d6cc27f1e3b72fb829ac8ec864fc2045e8684b5bfb2b46b0a922330c84d6ea', null)
on conflict (token_hash) do nothing;
