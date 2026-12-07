# NOW — 마지막 상태판 (30줄 이내, 매 작업 끝에 덮어쓰기)

- 갱신: 2026-12-07
- 현재 작업: 로컬 self-hosted Supabase 연결 · 콘솔 유저 관리 — 상태: 완료, PR 머지
- 마지막으로 한 일: 로컬 Supabase(db·auth·rest·realtime, `-p youp-supabase`, 입구 54321) 기동·마이그레이션 0001~0006·시연 데이터, api를 `apps/api/.env.local`(DB_MODE=postgres)로 연결 — 실제 적용 중 버그 3건 수정(roles.sql · 0004 발행 중복 · 0006 pgcrypto 경로). 콘솔 ‘유저 관리’(`/users`, `GET /api/admin/users`: 운영자 역할별 + 청년 익명 U-XXXX). 예전 토큰 401 처리. README 로그인 경로·화면 형태·개발 단계
- 지금까지 단계: 기획(PR #1) → W0 → M0~M1 MVP 뼈대 → 음성 V0·메모리 DB 시연 → 웨이브 C → 실시간 현황 → 웹 E2E → Must 수용 기준 마무리
- 다음 할 일(MVP 밖): task-009 실제 소셜 로그인(카카오) · 06 전날 알림 · 상한 도달 시 설문 시나리오 테스트 · 네이티브 앱 빌드 · caddy 입구·이미지 빌드 확인
- 막힌 것: 없음 (`db-test.sh`·migrate는 Git Bash에서 `MSYS_NO_PATHCONV=1` 필요)
- 열린 질문(사용자 확인 필요): ADR 0008 임시 규칙 4건 기관 확정, 보류 '유지' 문구, CODEOWNERS 실제 계정, 실제 STT 선택(task-015), 0P 행사 상한 안내(`capped`)
- 작업 방식(사용자 지시 2026-12-07): MVP 최소 범위만, 데이터는 mock, 리뷰 단계 생략(테스트만 확인)
- SDLC 단계: 06 개발 (MVP Must 화면·수용 기준 mock 기준 충족)
- 테스트 상태: typecheck · 단위 · DB(Docker+PGlite, test_0006 포함) · 로컬 Supabase에서 smoke 19 + smoke-features 33 · E2E users 통과
- 참고: E2E는 동시에 두 번 돌리면 `test-results` 충돌(ENOENT)
- 남은 작업: tasks/README.md 대기·진행 항목(002·004·009·015·016) + 발견한 문제 표
