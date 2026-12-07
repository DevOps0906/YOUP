# 08. 출석 도장 · 내 정보 캘린더

| 항목 | 내용 |
| --- | --- |
| 목표 | 인증한 날 출석 도장을 하루 한 번 찍고(+50P), 최근 7일 3회면 다음 날 보너스 +500P. 월 캘린더에서 날짜별 활동을 본다. |
| 일정 | 3~4주 |
| 작업 위치 | `apps/youth/src/features/{attendance,me}` · `apps/api/src/app/api/attendance` · `workers/ai/src/jobs/weekly-bonus.ts` |

## 시안 화면
- [출석 캘린더 · 도장 → 적립](https://claude.ai/artifact/PgB6FNTymF51QxACWKJBdB#artboard-Attendance) — `/checkin/attendance`
- [내 정보 · 출석 캘린더](https://claude.ai/artifact/PgB6FNTymF51QxACWKJBdB#artboard-Me) — `/me`

## 수용 기준
1. **인증한 청년** · 도장 버튼을 누르면 → 캘린더 오늘 칸이 채워지고 ‘오늘 적립 +1,050P’가 보인다
2. **청년** · 같은 날 다시 누르면 → ‘오늘은 이미 찍었어요’
3. **최근 7일 3회 출석한 청년** · 다음 날 00:10이 지나면 → 원장에 `weekly_bonus +500`
4. **청년** · 내 정보에서 12일을 누르면 → 신청한 클래스가 점선 칸과 함께 보인다

## API
- `POST /api/attendance` → `stamp_attendance()`
- Supabase 직접: 월 단위 `attendance`, `checkins`, `applications`

## DB
- `attendance` (사용자·날짜 유일)
- `grant_weekly_bonus()` (cron)

## 예외 · 빈 상태 · 주의
- 인증 없이 도장 → 거절 (P0005)
- 자정 넘어 인증 → 날짜는 서울 기준

## 시안 → 구현 메모
- 출석 캘린더 · 도장 → 적립: 도장 전·후 두 상태가 한 화면. 홈 탭으로 가면 ‘참여 후’ 첫 화면
- 내 정보 · 출석 캘린더: 날짜 선택은 로컬 상태. 월 이동 ‹ › 동작

## 테스트
- SQL: 이중 도장 거절
- 단위: 주간 보너스 경계 (6일·7일)
- E2E: 도장 → 홈 참여 후 상태

## 완료 기준
- [ ] 위 수용 기준 전부 통과 (E2E 또는 SQL 테스트로)
- [ ] 화면이 시안 아트보드와 같음 (PR에 스크린샷 + 아트보드 링크)
- [ ] 터치 44px · 대비 4.5:1 · 키보드 포커스 확인
- [ ] 포인트·인증이 걸리면 DB 함수 경유, 감사 로그 대상이면 기록 확인
- [ ] 이 명세와 기획서가 바뀐 내용으로 갱신됨
