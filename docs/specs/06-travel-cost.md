# 06. 이동 비용 · 신청

| 항목 | 내용 |
| --- | --- |
| 목표 | 이동 시간·왕복 교통비·받는 포인트를 한 번에 보여 주고, 2단계부터 교통비 일부를 포인트로 돌려준다. |
| 일정 | 7~8주 |
| 작업 위치 | `apps/youth/src/app/event/{cost,applied}` · `apps/youth/src/features/{travel-cost,applications}` · `apps/api/src/app/api/{travel-cost,applications}` · `packages/core/src/domain/fare.ts` |

## 시안 화면
- [이동 비용 · 2단계 활동](https://claude.ai/artifact/PgB6FNTymF51QxACWKJBdB#artboard-TravelCost) — `/event/cost?id=`
- [신청 완료](https://claude.ai/artifact/PgB6FNTymF51QxACWKJBdB#artboard-Applied) — `/event/applied?id=`

## 수용 기준
1. **청년** · 2단계 활동의 이동 비용을 열면 → 버스 15분 · 왕복 3,000원 · 받는 포인트가 보인다
2. **기후동행카드가 있는 청년** · 같은 화면을 열면 → 교통비가 0원으로 표시된다
3. **청년** · 신청하기를 누르면 → 신청 완료 화면, 내 정보 캘린더에 점선, 전날 저녁 알림 예약
4. **청년** · 하루 전까지 취소하면 → `applications.status='cancelled'`, 불이익 없음

## API
- `GET /api/travel-cost/:eventId`
- `POST /api/applications` · `PATCH /api/applications/:eventId`

## DB
- `travel_estimates` (동네×장소 캐시)
- `fare_table`
- `applications`

## 예외 · 빈 상태 · 주의
- 경로 API 실패 → 캐시값 + ‘예상’ 표시
- 온라인 행사는 이동 비용 화면 생략
- 보전 계산식은 결정 필요 (기획서 17장)

## 시안 → 구현 메모
- 이동 비용 · 2단계 활동: 금액은 코드 계산값만 표시. 기후동행카드 보유 시 교통비 0원
- 신청 완료: 취소 시 확인 시트 한 번

## 구현 메모
- 계약: `@youp/core/contracts/journey` · 클라이언트 `@youp/core/clients/journey`(`createJourneyApi`). 서버 `apps/api/src/server/services/journey.ts`.
- `GET /api/travel-cost/:eventId`: 내 동네(`profiles.neighborhood_id`) × 장소 `travel_estimates` + `fare_table` 편도 기본요금. 없으면 `travel=null` + `unavailableReason`(`online`·`no_neighborhood`·`no_estimate`). 도보·온라인 0원, 기후동행카드 보유 시 버스·지하철·환승 0원(`roundTripFare`). 값은 캐시라 화면에 ‘예상’ 표시.
- 교통비 보전: 계산식 미결정 → 2단계 이상이면 `subsidyNotice=true`, 화면은 “교통비 보전은 기관 확정 후 안내” 문구만. 적립 로직 없음.
- `POST /api/applications` `{eventId}` → 201. 신청 중·참여면 `ALREADY_APPLIED`, 취소했던 건 다시 `applied`. 지난 행사 `EVENT_NOT_OPEN`. `activity_log(apply)` 기록.
- `PATCH /api/applications/:eventId` `{status:'cancelled'}` → 신청 중이 아니면 `NOT_APPLIED`. 불이익 없음. 공용 preflight가 GET·POST만 알려 이 경로의 OPTIONS가 PATCH를 더한다.
- `GET /api/applications`: 내 신청 목록(`eventDate`=캘린더 점선 날짜, `freeCancelUntil`=행사 전날 끝).
- 내 정보 캘린더(`/me`)가 `GET /api/applications`의 `applied` 항목을 점선(‘신청함’)으로 표시하고, 신청한 행사가 있는 마지막 달까지 다음 달로 넘겨 볼 수 있다. 미리보기 → 이동 비용 링크 있음.
- 남은 일: 전날 저녁 알림 예약(알림 기능 미구현, MVP 범위 밖).

## 테스트
- 단위: 요금 계산 (버스·지하철·환승·기후동행카드)
- E2E: 신청 → 캘린더 점선

## 완료 기준
- [ ] 위 수용 기준 전부 통과 (E2E 또는 SQL 테스트로)
- [ ] 화면이 시안 아트보드와 같음 (PR에 스크린샷 + 아트보드 링크)
- [ ] 터치 44px · 대비 4.5:1 · 키보드 포커스 확인
- [ ] 포인트·인증이 걸리면 DB 함수 경유, 감사 로그 대상이면 기록 확인
- [ ] 이 명세와 기획서가 바뀐 내용으로 갱신됨
