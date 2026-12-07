-- 0006: 실제 Supabase 호환 — pgcrypto가 `extensions` 스키마에 있어 search_path=public 고정 함수가
-- gen_random_bytes를 찾지 못한다(쿠폰 교환 실패). 2026-12-07 로컬 self-hosted Supabase 적용 중 발견.
-- `extensions` 스키마가 없는 Postgres·PGlite에서는 search_path의 없는 스키마가 무시되므로 동작이 같다.

alter function redeem_coupon(uuid, uuid) set search_path = public, extensions;
alter function redeem_coupon(uuid, uuid, text) set search_path = public, extensions;
