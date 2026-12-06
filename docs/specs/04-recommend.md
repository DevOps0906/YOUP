# 04. 오늘의 할 일 · 추천 이유 · 탐색

| 항목 | 내용 |
| --- | --- |
| 목표 | 매일 아침 1~3개의 활동과 이유 한 줄을 준다. 처음에는 규칙 기반, 5주 차부터 RAG. |
| 일정 | 3~4주(규칙) · 5~6주(RAG) |
| 작업 위치 | `apps/youth/src/features/{recommend,explore}` · `workers/ai/src/jobs/recommend.ts` · `workers/ai/src/prompts/recommend.*` · `apps/api/src/app/api/recommend` |

## 시안 화면
- [오늘의 할 일 3개](https://claude.ai/artifact/PgB6FNTymF51QxACWKJBdB#artboard-Today) — `/today`
- [추천 이유 보기](https://claude.ai/artifact/PgB6FNTymF51QxACWKJBdB#artboard-WhyRec) — `/today/why?id=`
- [탐색 · 행사 목록](https://claude.ai/artifact/PgB6FNTymF51QxACWKJBdB#artboard-Explore) — `/explore`
- [콘솔 · AI 에이전트](https://claude.ai/artifact/82yyUMYhPciBp3Stzxunvt#artboard-Agents) — `/agents`

## 수용 기준
1. **청년** · 아침에 /today를 열면 → 06:00에 만든 1~3개가 보이고, 첫 카드만 강조 테두리다
2. **06:00 전에 가입한 청년** · /today를 열면 → 규칙 기반 추천이 즉시 만들어져 보인다
3. **청년** · ‘이 추천이 맞지 않나요? › 너무 멀어요’를 누르면 → `activity_log(dismiss, reason=far)`가 남고 다음 추천에서 같은 행사가 빠진다
4. **청년** · 탐색에서 ‘걸어서 15분’과 단계 1을 고르면 → 조건에 맞는 행사만, 가까운 순으로 보인다

## API
- `GET /api/recommend` — 오늘 추천 (없으면 규칙 기반 즉시 생성)
- `GET /api/recommend/why?id=` — 코드가 만든 근거(성향·설문·4주 습관)
- Supabase 직접: `events`(published) 목록

## DB
- `recommendations`, `activity_log`
- `candidate_events()` (필터 + pgvector 20개)
- `event_embeddings`, `user_taste_embeddings`

## 예외 · 빈 상태 · 주의
- LLM 응답이 후보 밖 id·금지어 포함 → 버리고 규칙 상위 3개
- 후보 0개 → 0단계 온라인 활동 1개라도 보여 줌
- ‘고립’ 등 금지어는 `workers/ai/src/eval/banned.ts`

## 시안 → 구현 메모
- 오늘의 할 일 3개: 카드 테두리 강조(2px)는 1순위 1개만. 단계별 태그 색: 0 흰색·1 민트·2 주황·3 남색
- 추천 이유 보기: 근거 값은 코드가 만든 사실만. LLM 문장은 ‘이유 한 줄’에만
- 탐색 · 행사 목록: ‘지도로 보기’는 2차(Could). 첫 구현은 목록만
- AI 에이전트: 비용은 `agent_runs.cost_won` 월 합계

## 테스트
- 골든 셋 30건 (입력 → 기대 후보)
- 단위: 가중치 α = min(활동 수/5, 1)
- 부하: 06:00 300명 생성 10분 안

## 완료 기준
- [ ] 위 수용 기준 전부 통과 (E2E 또는 SQL 테스트로)
- [ ] 화면이 시안 아트보드와 같음 (PR에 스크린샷 + 아트보드 링크)
- [ ] 터치 44px · 대비 4.5:1 · 키보드 포커스 확인
- [ ] 포인트·인증이 걸리면 DB 함수 경유, 감사 로그 대상이면 기록 확인
- [ ] 이 명세와 기획서가 바뀐 내용으로 갱신됨
