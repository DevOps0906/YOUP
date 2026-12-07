# NOW — 마지막 상태판 (30줄 이내, 매 작업 끝에 덮어쓰기)

- 갱신: 2026-12-07
- 현재 작업: task-029 콘솔 현황 실시간(ADR 0009) — 상태: 구현·검증 완료, 커밋 전
- 마지막으로 한 일: 0004 `pg_notify('org_live')` 트리거, api `GET /api/admin/live`(SSE, LISTEN 1연결·기관별 전달·5분 수명·동시 3/500), core `openLiveStream`·`parseSse`, `@youp/supabase` `subscribeOrgLive`, 콘솔 `useLiveChanges` + 현황 연결, ADR 0009 · 기획서 8장 · 명세 11 갱신
- 지금까지 단계: 기획(PR #1) → W0 → M0~M1 MVP 뼈대 → 음성 V0·메모리 DB 시연 → 웨이브 C → 실시간 현황(M1 G1 기준 충족: 메모리 DB에서 체크인 → 콘솔 알림 29ms)
- 다음 할 일: ① Docker 복구 후 실제 Postgres로 API 통합 테스트·`db-test`·실시간 확인 ② 웹 E2E(`e2e/web`) — 앱 인증 → 콘솔 숫자 5초 안 ③ 상한 도달 시 설문 시나리오 테스트 ④ task-009 실제 소셜 로그인
- 막힌 것: Docker Desktop 응답 없음(`docker info` 시간 초과) → 실제 DB 통합 테스트·actionlint 미실행. 브라우저 확장 미연결 → 콘솔 화면 실시간 표시는 눈으로 확인 못 함
- 열린 질문(사용자 확인 필요): ADR 0008 임시 규칙 4건 기관 확정, 보류 '유지' 문구, CODEOWNERS 실제 계정, 실제 STT 선택(task-015), 0P 행사 상한 안내(`capped`)
- SDLC 단계: 06 개발 (M1 G1 실시간 기준 확보, 실제 인프라 연동 전)
- 담당 모델/도구: 팀장
- 수정 파일: packages/db/supabase/migrations/0004 · packages/db/tests/test_0004 · packages/{core,supabase} · apps/api(server/live·memory-db·admin/live·demo/smoke.mjs) · apps/console(console-approvals) · docs(ADR 0009·기획서·명세 11) · AGENTS.md · tasks/**
- 테스트 상태: turbo typecheck·test·build 14/14(캐시 없이), api 202건 · core 32건 · ai-worker 64건 통과, db test(0002·0003·0004·smoke) 통과, smoke.mjs 전체 통과(실시간 단계 포함)
- 참고: 8000(api)·3000·3001 개발 서버는 이 세션 전부터 떠 있던 것 — 건드리지 않음
- 남은 작업: tasks/README.md 대기·진행 항목(002·004·009·015·016) + 발견한 문제 표
