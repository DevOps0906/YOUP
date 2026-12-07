# 03. MBTI 성향 테스트 · 생활 설문 · 월 1회 상태 체크

| 항목 | 내용 |
| --- | --- |
| 목표 | 선택 설문으로 추천을 더 맞춘다. 설문마다 포인트는 한 번만, 진단에는 쓰지 않는다. |
| 일정 | 7~8주 |
| 작업 위치 | `apps/youth/src/app/survey/{mbti,life,status}` · `apps/youth/src/features/survey` · `packages/core/src/domain/surveys.ts` · `apps/api/src/app/api/{mbti,survey}` |

## 시안 화면
- [MBTI 성향 테스트 · 시작](https://claude.ai/artifact/PgB6FNTymF51QxACWKJBdB#artboard-MbtiTest) — `/survey/mbti`
- [MBTI 문항 (5 / 12)](https://claude.ai/artifact/PgB6FNTymF51QxACWKJBdB#artboard-MbtiQuestion) — `/survey/mbti (question 단계)`
- [MBTI 결과 · 추천 반영](https://claude.ai/artifact/PgB6FNTymF51QxACWKJBdB#artboard-MbtiResult) — `/survey/mbti (result 단계)`
- [생활 설문 10문항](https://claude.ai/artifact/PgB6FNTymF51QxACWKJBdB#artboard-Survey) — `/survey/life`
- [월 1회 상태 체크](https://claude.ai/artifact/PgB6FNTymF51QxACWKJBdB#artboard-StatusCheck) — `/survey/status`
- [콘솔 · 설문 응답 집계](https://claude.ai/artifact/82yyUMYhPciBp3Stzxunvt#artboard-SurveyAgg) — `/surveys`

## 수용 기준
1. **청년** · MBTI 12문항을 끝까지 고르면 → 4축 결과와 ‘추천에 이렇게 반영돼요’가 보이고 +300P가 한 번 쌓인다
2. **청년** · MBTI를 다시 하거나 직접 고치면 → 결과는 바뀌지만 포인트는 늘지 않는다
3. **청년** · 생활 설문 3번(거리)에서 ‘걸어서 15분 안’을 고르면 → 1단계 추천에서 걸어서 15분 넘는 곳이 빠진다
4. **청년** · 생활 설문 문항을 건너뛰면 → 그 조건은 ‘상관없음’으로 처리된다
5. **청년** · 이번 달 상태 체크 3문항을 고르면 → +100P가 쌓이고 같은 달에 다시 해도 포인트는 없다

## API
- `PUT /api/mbti` — 결과(test/manual)·축 점수 저장 → `complete_survey('mbti')`
- `PUT /api/survey/:code` — 문항 답 저장, 마지막이면 완료
- api가 생활 설문 답을 `user_preferences`로 정리

## DB
- `surveys`, `survey_questions`(seed 25문항)
- `survey_responses`, `survey_completions`
- `mbti_results`, `user_preferences`

## 예외 · 빈 상태 · 주의
- 문항 문구는 `packages/core/domain/surveys.ts`와 seed가 같은 원본에서 생성 (어긋남 방지)
- ‘공식 MBTI® 검사가 아님’ 문구 고정
- 상태 체크 결과를 청년에게 점수로 보여 주지 않음

## 시안 → 구현 메모
- MBTI 성향 테스트 · 시작: 시안 3·3-1·3-2는 한 경로 안의 단계(intro → question → result / input). 경로를 나누지 않음
- MBTI 문항 (5 / 12): 고르면 바로 다음 문항. 이전 버튼으로 수정 가능
- MBTI 결과 · 추천 반영: 다시 하면 포인트 안내 문구를 ‘처음 한 번만’으로 바꿈
- 생활 설문 10문항: 건너뛴 문항은 ‘건너뜀’으로 요약에 표시
- 월 1회 상태 체크: 진단 아님 문구 고정. 결과를 청년에게 점수로 보여 주지 않음
- 설문 응답 집계: 5명 미만 칸은 ‘—’ 표시

## 테스트
- 단위: 12문항 → 유형 계산 (동점 없음)
- SQL: complete_survey 두 번 → 300, 0
- E2E: 설문 10문항 + 건너뛰기

## 완료 기준
- [ ] 위 수용 기준 전부 통과 (E2E 또는 SQL 테스트로)
- [ ] 화면이 시안 아트보드와 같음 (PR에 스크린샷 + 아트보드 링크)
- [ ] 터치 44px · 대비 4.5:1 · 키보드 포커스 확인
- [ ] 포인트·인증이 걸리면 DB 함수 경유, 감사 로그 대상이면 기록 확인
- [ ] 이 명세와 기획서가 바뀐 내용으로 갱신됨

## 구현 메모
- 계약 `@youp/core/contracts/survey` · 클라이언트 `@youp/core/clients/survey` · 서비스 `apps/api/src/server/services/survey.ts`.
- `GET /api/survey/:code`(문항 + 이번 기간 내 답 + 완료 여부) · `PUT /api/survey/:code`(`life`·`status_check`만, `{ answers: { 문항: 값 | null }, toggles?, complete? }`, null = 건너뜀 → 응답 행 삭제) · `PUT /api/mbti`(`{source:'test', answers}` 또는 `{source:'manual', type}`) · `GET /api/admin/surveys`.
- 포인트는 `complete_survey()`만 쌓고, 응답의 `awarded`는 이번에 실제로 쌓인 원장 금액(이미 받았으면 0).
- 채점: 축마다 3문항, 2개 이상 고른 쪽(`scoreMbti`, 4096가지 조합 단위 테스트). 직접 입력은 `axis_scores = {}`.
- 생활 설문 → `user_preferences`(`lifePreferences`): 건너뜀은 `max_travel`·`time_slot`·`weekday_pref` = `any`, 나머지는 null(조건 없음). 예산 `more` = null. 기후동행카드는 토글(`toggles: ['climate_card']`)로 받아 `has_climate_card`에 둔다.
- 상태 체크는 3문항을 모두 골라야 완료. 화면은 점수·판정 없이 고마움·포인트만 보여 준다.
- 콘솔 집계: 집계 뷰 + `k_anon` 개수만, 5명 미만·응답 없음은 모두 ‘—’(0과 1~4를 구분하지 않음).
- 수용 기준 1~5는 `services/survey.integration.test.ts`(메모리 DB, 실제 DB 함수)로 확인. 시연 응답은 `apps/api/demo/seed-demo-survey.sql`.