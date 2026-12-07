# NOW — 마지막 상태판 (30줄 이내, 매 작업 끝에 덮어쓰기)

- 갱신: 2026-12-07
- 현재 작업: MVP 최소 완성(모든 데이터 연결은 mock: `DB_MODE=memory` · `AUTH_MOCK=1` · 키 없을 때 mock LLM/STT) — 상태: 완료, main 머지
- 마지막으로 한 일: 명세 06 내 정보 캘린더 신청 점선(+다음 달 이동) · 명세 12 ‘승인하고 기관에 제출’(0005 `submit_report` → L2 감사 기록 + 인쇄/PDF, `POST /api/admin/reports/submit`, 리포트 `submittedAt`)
- 지금까지 단계: 기획(PR #1) → W0 → M0~M1 MVP 뼈대 → 음성 V0·메모리 DB 시연 → 웨이브 C → 실시간 현황 → 웹 E2E → Must 수용 기준 마무리
- 다음 할 일(MVP 밖): 06 전날 알림 · 상한 도달 시 설문 시나리오 테스트 · task-009 실제 소셜 로그인 · 실제 Supabase/DB 연결
- 막힌 것: 없음 (Docker 복구됨 — `db-test.sh`는 Git Bash에서 `MSYS_NO_PATHCONV=1` 필요)
- 열린 질문(사용자 확인 필요): ADR 0008 임시 규칙 4건 기관 확정, 보류 '유지' 문구, CODEOWNERS 실제 계정, 실제 STT 선택(task-015), 0P 행사 상한 안내(`capped`)
- 작업 방식(사용자 지시 2026-12-07): MVP 최소 범위만, 데이터는 mock, 리뷰 단계 생략(테스트만 확인)
- SDLC 단계: 06 개발 (MVP Must 화면·수용 기준 mock 기준 충족)
- 테스트 상태: typecheck 8/8 · 단위 4/4 · DB(Docker `db-test` + PGlite) 통과 · E2E 16/16 통과
- 참고: E2E는 동시에 두 번 돌리면 `test-results` 충돌(ENOENT)
- 남은 작업: tasks/README.md 대기·진행 항목(002·004·009·015·016) + 발견한 문제 표
