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

## 구현 메모 (0002 · ADR 0008 반영)
- **현장 6자리 코드**: `siteCode` = HMAC-SHA256(스팟 비밀값, `code:<site>:<step>`) 앞 4바이트 → 10^6 나머지(앞자리 0 유지). QR과 같은 60초 단계, 현재 ±1단계를 일정 시간 비교. `POST /api/checkin/code` {site, code, deviceId} → `do_checkin_code()`(`checkins.method='code'`, 거리 확인 생략). 틀리면 `CODE_INVALID`(P0011 의미). 사용자당 10분에 5번까지 시도(첫 await 전에 동기로 1회 예약, 코드가 맞으면 되돌림 → 동시 요청으로도 넘지 못함), 넘으면 `RATE_LIMITED`(임시: 프로세스 메모리). 코드 인증·적립 확인 중 경로는 `requireYouth`(탈퇴 사용자 차단).
- **스팟 고르기**: `GET /api/checkin/sites?eventId=` — published 행사의 active 스팟 id·이름만. eventId가 없으면 내가 신청한 행사 + 오늘 열리는(상시 포함) 행사.
- **키오스크 기기 인증**: `x-kiosk-key` → sha256 hex → `kiosk_devices`(active, `qr_site_id`가 그 스팟이거나 null이면 같은 기관 스팟), 허용 시 `last_seen_at` 갱신. 테이블에 없는 키만 `KIOSK_DEVICE_KEYS`로 임시 허용. `GET /api/kiosk/qr-token` 응답은 `KioskQrV2Response`(기존 필드 + `code`). 시연 기기: `apps/api/demo/seed-demo-kiosk.sql`('demo-kiosk', 기관 a1).
- **출석 응답 V2**(`AttendanceV2Response`): 보류 인증이면 `points 0` + `pendingPoints`(보류 건에 더해진 만큼, DB 값 차이) → “확인 후 함께 적립돼요”. 정상 인증인데 원장 행이 없으면 `capReached` → 하루 상한 안내.
- **적립 확인 중**: `GET /api/points/holds/:id`(본인만) · `POST /api/points/holds/:id/appeal`(본인 · `held` · 한 번만 → `appealed_at`, 감사 로그 `points.hold_appeal`). 이미 요청했거나 결정됨 → `ALREADY_SUBMITTED`, 남의 것·없음 → `NOT_FOUND`.
- 계약: `@youp/core/contracts/checkin-code` · 클라이언트 `@youp/core/clients/checkin`(`createCheckinApi`).
- **보류 해제와 하루 상한**: 보류 해제(hold_release)는 하루 상한(3,000P)을 거치지 않는다(보류 건에 더한 출석 +50 포함). 의도: 확인된 적립은 상한 예외(djust·hold_release) — 인증 당일 상한 판정은 이미 보류 시점의 규칙으로 끝났고, 확인이 늦어진 것으로 청년에게 불리하지 않게 한다.
