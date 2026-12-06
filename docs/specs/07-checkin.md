# 07. QR 인증 · 현장 QR 화면 · 적립 보류

| 항목 | 내용 |
| --- | --- |
| 목표 | 1분마다 바뀌는 QR과 위치 50m 확인으로 실제 참여를 인증한다. 의심 건은 적립만 보류하고 사람이 확인한다. |
| 일정 | 3~4주 |
| 작업 위치 | `apps/youth/src/features/checkin` · `apps/console/src/app/kiosk/qr` · `apps/api/src/app/api/{checkin,kiosk}` · `apps/api/src/server/totp.ts` |

## 시안 화면
- [QR 인증](https://claude.ai/artifact/PgB6FNTymF51QxACWKJBdB#artboard-QR) — `/checkin`
- [적립 확인 중](https://claude.ai/artifact/PgB6FNTymF51QxACWKJBdB#artboard-PointHold) — `/me/points/hold?id=`
- [콘솔 · 현장 QR 화면](https://claude.ai/artifact/82yyUMYhPciBp3Stzxunvt#artboard-QrDisplay) — `/kiosk/qr?site=`
- [콘솔 · 승인함](https://claude.ai/artifact/82yyUMYhPciBp3Stzxunvt#artboard-Approvals) — `/approvals`

## 수용 기준
1. **청년** · 입구 QR을 비추면 → 몇 초 안에 출석 캘린더로 넘어가고 참여 포인트가 쌓인다
2. **청년** · 1분 넘은 QR 사진을 비추면 → ‘QR이 바뀌었어요, 다시 비춰 주세요’가 보인다
3. **청년** · 행사장 50m 밖에서 비추면 → ‘조금 더 가까이’ 안내와 직접 코드 입력 버튼이 보인다
4. **같은 기기에서 세 번째 계정** · 인증하면 → 출석은 남고 포인트는 보류, 청년 화면에는 ‘확인 중’만 보인다
5. **현장 태블릿** · QR 화면을 띄우면 → 60초마다 서버가 만든 새 토큰을 받아 그린다

## API
- `POST /api/checkin` — HMAC 검증 → `do_checkin()`
- `GET /api/kiosk/qr-token?site=` — 기기 토큰 인증
- `POST /api/points/holds/:id/appeal`

## DB
- `qr_sites` (비밀값)
- `checkins` (스팟·날짜 유일)
- `point_holds`
- 신규: `kiosk_devices`

## 예외 · 빈 상태 · 주의
- 위치 권한 거부 → 직접 코드 입력 (현장 화면의 6자리)
- 실내 위치 오차 → 반경 스팟별 조정
- QR 비밀값은 api에만

## 시안 → 구현 메모
- QR 인증: 시안의 ‘인증되면’ 버튼은 실제로는 자동 이동. 실패 3종(만료·50m 밖·이미 인증) 안내 화면 추가
- 적립 확인 중: ‘부정’, ‘의심’ 같은 말은 청년 화면에 쓰지 않음
- 현장 QR 화면: QR 비밀값은 브라우저에 두지 않음. 서버가 만든 토큰만 받아 그림
- 승인함: ‘고쳐서 승인’은 payload 편집 시트 후 승인

## 테스트
- SQL: 중복·만료·50m 밖·같은 기기 (test_smoke)
- Maestro: 실제 기기 카메라·위치 권한
- 부하: 동시 인증 50건

## 완료 기준
- [ ] 위 수용 기준 전부 통과 (E2E 또는 SQL 테스트로)
- [ ] 화면이 시안 아트보드와 같음 (PR에 스크린샷 + 아트보드 링크)
- [ ] 터치 44px · 대비 4.5:1 · 키보드 포커스 확인
- [ ] 포인트·인증이 걸리면 DB 함수 경유, 감사 로그 대상이면 기록 확인
- [ ] 이 명세와 기획서가 바뀐 내용으로 갱신됨
