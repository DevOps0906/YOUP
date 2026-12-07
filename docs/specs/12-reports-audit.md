# 12. 포인트·예산 · 설문 집계 · AI 에이전트 · 리포트 · 감사 로그

| 항목 | 내용 |
| --- | --- |
| 목표 | 기관이 보고서에 쓸 숫자를 개인 식별 없이 뽑고, 사람·AI의 모든 실행을 추적한다. |
| 일정 | 7~8주 |
| 작업 위치 | `apps/console/src/app/(main)/{points,surveys,agents,reports,audit}` · `workers/ai/src/jobs/report.ts` · `apps/api/src/app/api/admin/{report,audit}` |

## 시안 화면
- [콘솔 · 포인트·예산](https://claude.ai/artifact/82yyUMYhPciBp3Stzxunvt#artboard-Points) — `/points`
- [콘솔 · 설문 응답 집계](https://claude.ai/artifact/82yyUMYhPciBp3Stzxunvt#artboard-SurveyAgg) — `/surveys`
- [콘솔 · AI 에이전트](https://claude.ai/artifact/82yyUMYhPciBp3Stzxunvt#artboard-Agents) — `/agents`
- [콘솔 · 성과 리포트](https://claude.ai/artifact/82yyUMYhPciBp3Stzxunvt#artboard-Report) — `/reports`
- [콘솔 · 감사 로그](https://claude.ai/artifact/82yyUMYhPciBp3Stzxunvt#artboard-Audit) — `/audit`

## 수용 기준
1. **운영자** · 12월 리포트를 열면 → 측정 ①②③, 참여 흐름, 단계 이동(5명 미만 ‘<5’)과 AI 요약 초안이 보인다
2. **운영자** · ‘승인하고 기관에 제출’을 누르면 → L2 승인 기록과 함께 PDF가 만들어진다
3. **운영자** · 감사 로그를 ‘AI’·‘L2’로 거르면 → 해당 실행만 보이고 CSV로 내려받을 수 있다
4. **운영자** · AI 에이전트 화면을 열면 → 에이전트별 마지막 실행, 이번 달 LLM 비용과 상한이 보인다

## API
- `POST /api/admin/reports/submit` `{month}` → `{month, submittedAt}` (DB 함수 `submit_report`, 0005)
- `GET /api/admin/audit.csv`

## DB
- `v_org_first_participation` 등 집계 뷰
- `agent_runs`, `agent_permissions`, `audit_log`

## 예외 · 빈 상태 · 주의
- 리포트에 이름·연락처·개인 기록 없음
- 감사 로그 수정·삭제 불가 (트리거)
- LLM 월 비용 상한 넘으면 ai-worker가 상위 모델 호출 중단, 규칙 기반으로 대체

## 시안 → 구현 메모
- 포인트·예산: 청년 ID는 해시 앞 4자리만 (U-3F2A)
- 설문 응답 집계: 5명 미만 칸은 ‘—’ 표시
- AI 에이전트: 비용은 `agent_runs.cost_won` 월 합계
- 성과 리포트: 제출은 L2 승인 후
- 감사 로그: 무한 스크롤 대신 페이지 50행

## 구현 메모
- 계약 `@youp/core/contracts/rewards`(포인트·예산 · 리포트 · 감사 로그). api 서비스 `rewards.ts`(포인트·예산) · `reports.ts`(리포트 · 감사 로그 · CSV).
- `GET /api/admin/points`: `point_rules` · 이번 달 `org_budgets` · 상점별 쿠폰 교환·사용 · `v_org_ledger_recent` 최신 50건(U-XXXX) · 이번 달 적립·쿠폰 사용 합계(관련 인원 5명 미만이면 null → ‘—’).
- `GET /api/admin/reports?month=YYYY-MM`: ① `v_org_first_participation`(목표 25%) ② 그 달 참여자 중 이전 참여가 있는 사람의 최고 단계 상승 비율 ③ 보상 종료 시점이 없어 null + 이유. 참여 흐름(가입 → 첫 참여 → 다른 날 재참여 → 첫 참여보다 높은 단계), `v_org_stage_checkins`. 모든 인원은 `k_anon`, 비율도 분자·분모가 숨겨지면 null. 초안은 코드가 숫자로 만든 사실 문장(LLM 없음).
- PDF: 별도 라이브러리 없이 `/reports` 화면의 ‘인쇄 · PDF로 저장’(브라우저 인쇄, `@media print`로 사이드바·조작 버튼 숨김). 기획서 8장의 `GET /api/admin/report.pdf`는 만들지 않았다. ‘승인하고 기관에 제출’은 확인 후 `POST /api/admin/reports/submit` → DB 함수 `submit_report`(0005, 기관 admin·manager만, 이번 달 이전 달만)가 감사 로그에 `report.submit`(L2·approved)을 남기고, 화면이 인쇄(PDF) 창을 연다. `GET /api/admin/reports` 응답의 `submittedAt`으로 제출 여부를 보인다. 실제 기관 전송(메일·공문)은 MVP 범위 밖.
- 감사 로그: `GET /api/admin/audit?page=&actor=all|operator|agent|system|youth&level=all|L0~L3&q=` 페이지 50행, 기관 범위, 청년 주체·`user` 대상은 U-XXXX. CSV는 `GET /api/admin/audit/export`(같은 거르기, UTF-8 BOM · CRLF · 수식 주입 방지 `'`, 최대 1만 행)이며 내려받은 일도 `audit.export`(L0)로 남는다. 기획서 8장 `audit.csv` 경로명 대신 `audit/export`.
- 화면에서 5명 미만은 ‘—’(설문 집계와 같은 표기)로 보인다.

## 테스트
- SQL: 집계 뷰 k-익명 (4명 → null)
- E2E: 리포트 PDF 생성
- 단위: 비용 상한 차단

## 완료 기준
- [ ] 위 수용 기준 전부 통과 (E2E 또는 SQL 테스트로)
- [ ] 화면이 시안 아트보드와 같음 (PR에 스크린샷 + 아트보드 링크)
- [ ] 터치 44px · 대비 4.5:1 · 키보드 포커스 확인
- [ ] 포인트·인증이 걸리면 DB 함수 경유, 감사 로그 대상이면 기록 확인
- [ ] 이 명세와 기획서가 바뀐 내용으로 갱신됨
