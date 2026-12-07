# 10. 포인트 · 쿠폰

| 항목 | 내용 |
| --- | --- |
| 목표 | 적립·사용을 원장에 한 줄씩 남기고, 동네 가게 쿠폰으로 바꾼다. 상점에서 PIN으로 사용 처리한다. |
| 일정 | 7~8주 |
| 작업 위치 | `apps/youth/src/features/{points,coupons}` · `apps/api/src/app/api/{redeem,coupons}` · `apps/console/src/features/points` |

## 시안 화면
- [포인트 · 원장 내역](https://claude.ai/artifact/PgB6FNTymF51QxACWKJBdB#artboard-Wallet) — `/me/points`
- [쿠폰 교환](https://claude.ai/artifact/PgB6FNTymF51QxACWKJBdB#artboard-Exchange) — `/me/coupons`
- [쿠폰 패스](https://claude.ai/artifact/PgB6FNTymF51QxACWKJBdB#artboard-CouponPass) — `/me/coupons/pass?id=`
- [콘솔 · 포인트·예산](https://claude.ai/artifact/82yyUMYhPciBp3Stzxunvt#artboard-Points) — `/points`

## 수용 기준
1. **청년** · 포인트 화면을 열면 → 잔액, 소멸 예정, 최근 내역, 보류 건수가 보인다
2. **잔액 4,600P 청년** · 3,000P 서점 쿠폰을 교환하면 → 원장 −3,000, 쿠폰 번호 발급, 30일 유효
3. **잔액이 부족한 청년** · 교환하려 하면 → 버튼이 비활성이고 부족한 포인트가 보인다
4. **상점 직원** · 쿠폰 패스에서 상점 PIN 4자리를 넣으면 → `coupon_issues.used_at`이 채워지고 다시 쓸 수 없다

## API
- `POST /api/redeem` → `redeem_coupon()`
- `GET /api/coupons/nearby`
- `POST /api/coupons/:id/use` (상점 PIN)

## DB
- `point_balances`, `points_ledger`, `coupons`, `coupon_issues`, `partners`
- 신규: `partners.pin_hash`, `org_budgets`, 뷰 `v_org_ledger_recent`

## 예외 · 빈 상태 · 주의
- 하루 상한 3,000P (조정·보류 해제 제외)
- 소멸 30일 전 알림 1회 (cron)
- PIN 5회 틀리면 10분 잠금

## 시안 → 구현 메모
- 포인트 · 원장 내역: 보류 건수가 0이면 링크 숨김
- 쿠폰 교환: 잔액 부족이면 교환 버튼 비활성 + 부족한 포인트 표시
- 쿠폰 패스: 시안의 ‘직원 확인’ 버튼은 상점 PIN 4자리 입력 시트로 구현 (청년이 혼자 처리 못 하게)
- 포인트·예산: 청년 ID는 해시 앞 4자리만 (U-3F2A)

## 구현 메모
- 계약 `@youp/core/contracts/rewards` · 클라이언트 `@youp/core/clients/rewards`(`createRewardsApi`). api 서비스 `apps/api/src/server/services/rewards.ts`, PIN `apps/api/src/server/pin.ts`.
- `GET /api/coupons/nearby`: 활성 쿠폰 + 활성 상점(내 기관). 내 최근 정상 인증 좌표(없으면 스팟 좌표) → 상점 장소 직선거리 순, 좌표가 없으면 상점 이름순. `shortfall`(모자란 포인트)은 서버가 계산한다.
- `POST /api/redeem` {couponId} → `redeem_coupon()` 그대로(잔액 부족 `INSUFFICIENT_POINTS`, 쿠폰 없음 `COUPON_UNAVAILABLE`). 감사 로그 `coupon.redeem`(대상 = 발급 건, 청년 ID 없음).
- `GET /api/coupons/mine` · `POST /api/coupons/:id/use` {pin 4자리}: 본인 발급 건만(아니면 404), 사용·만료·PIN 미설정은 `COUPON_UNAVAILABLE`.
- PIN: `scrypt$<솔트 hex>$<해시 hex>`(N=16384, 32바이트)를 `partners.pin_hash`에, 검증은 `timingSafeEqual`. 상점별 연속 5회 실패 → `pin_locked_until` = 10분 뒤(명세 ‘예외’ 값), 실패 횟수·잠금은 같은 트랜잭션에서 커밋한 뒤 오류(`PIN_INVALID`/`PIN_LOCKED`)로 돌려준다. 실패는 감사 로그 `coupon.pin_failed`(L1), 사용은 `coupon.use`.
- 화면: `/me/coupons`(첫 카드만 강조 · 부족하면 버튼 비활성 + “NP가 더 있으면…” · 교환 전 한 번 확인) → `/me/coupons/pass?id=`(쿠폰 번호 · 기한 · ‘상점에서 확인받기’ → 직원 PIN 시트).
- 시연(메모리 DB): `apps/api/demo/seed-demo-rewards.sql` — 상점 PIN `1234`, 500P 음료 쿠폰 · 1,500P 서점 쿠폰 추가.
- 남은 것: `redeem_coupon`의 멱등 키가 발급 번호라 같은 요청을 두 번 보내면 두 장이 발급된다(화면은 버튼을 막음). DB 함수에 요청 키를 받는 변경은 새 마이그레이션으로.

## 테스트
- SQL: 잔액 부족·상한·이중 적립
- 단위: PIN 잠금
- E2E: 교환 → 패스 → 사용 처리

## 완료 기준
- [ ] 위 수용 기준 전부 통과 (E2E 또는 SQL 테스트로)
- [ ] 화면이 시안 아트보드와 같음 (PR에 스크린샷 + 아트보드 링크)
- [ ] 터치 44px · 대비 4.5:1 · 키보드 포커스 확인
- [ ] 포인트·인증이 걸리면 DB 함수 경유, 감사 로그 대상이면 기록 확인
- [ ] 이 명세와 기획서가 바뀐 내용으로 갱신됨
