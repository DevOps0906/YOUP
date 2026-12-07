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
