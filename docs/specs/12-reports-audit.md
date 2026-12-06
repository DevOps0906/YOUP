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
- `GET /api/admin/report.pdf`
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
