# 0004. 포인트·인증은 DB 함수로만

- 상태: 채택 (2026-12-07)

## 배경
이중 적립·상한·잔액 불일치는 앱 코드에서 막으면 반드시 샌다.

## 결정
`award_points`, `do_checkin`, `stamp_attendance`, `redeem_coupon` 등은 service_role만 실행. 앱 → api → DB 함수.

## 메모
읽기는 Supabase 클라이언트 + RLS로 직접 (API 수를 줄임).
