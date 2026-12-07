# NOW — 마지막 상태판 (30줄 이내, 매 작업 끝에 덮어쓰기)

- 갱신: 2026-12-07
- 현재 작업: 웨이브 C(task-020~028) — 상태: 완료·커밋됨(최신 `4e7d290`), 실제 Postgres 통합 확인 전
- 마지막으로 한 일: 0002·0003 마이그레이션, 명세 02·03·04·05·06·07·09·10·12·13(V1) 구현, ai-worker(키 없으면 mock), 웨이브 C 보안 리뷰 🟡8 반영
- 지금까지 단계: 기획(PR #1) → W0 NOMAD·infra 초안 → M0~M1 MVP 뼈대(ui·youth·api·console·CI, 보안 7건) → 음성 V0·메모리 DB 시연 모드 → 웨이브 C
- 다음 할 일: ① Docker 복구 후 실제 Postgres로 API 통합 테스트·`db-test` ② 상한 도달 시 설문 시나리오 테스트 추가 ③ task-009 실제 소셜 로그인(실계정·Supabase 필요) ④ task-016 음성 길잡이 V2 착수 가능
- 막힌 것: Docker Desktop 응답 없음(`docker info` 15초 시간 초과, 2026-12-07 재확인) → 실제 DB 통합 테스트·actionlint 미실행. 그 전까지 통합 확인은 `DB_MODE=memory`(PGlite)로
- 열린 질문(사용자 확인 필요): ADR 0008 임시 규칙 4건 기관 확정, 보류 '유지' 문구('적립 안 함'), CODEOWNERS 실제 계정(지금 `@[백엔드-담당자]` 자리표시), 실제 STT 선택(task-015), 0P 행사 상한 안내(`capped` 필드)
- SDLC 단계: 06 개발 (M1~M3 기능 확장 완료, 실제 인프라 연동 전)
- 담당 모델/도구: 팀장 + 하위 에이전트(레인 DB·S·T·AI·V·P·Q) + 보안 리뷰어
- 수정 파일(웨이브 C): apps/{youth,console,api} · workers/ai · packages/{core,ui,db} · packages/db/supabase/migrations/0002·0003 · docs/specs · docs/decisions/0008 · tasks/**
- 테스트 상태(마지막 커밋 기준): turbo typecheck·test·build 14/14, api 194건 · ai-worker 64건 통과, db test(0002·0003·smoke) 통과, smoke.mjs·smoke-features.mjs 전체 통과. 실제 Postgres 통합은 미실행
- 남은 작업: tasks/README.md 대기·진행 항목(002·004·009·015·016) + 발견한 문제 표
