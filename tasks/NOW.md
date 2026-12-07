# NOW — 재진입 스냅샷 (30줄 이내, 매 작업 끝에 덮어쓴다)

- 갱신: 2026-12-07 09:55
- 현재 작업: task-000 저장소 운영 골격 — AI 코딩 팀 · Docker 실행 구성 — 상태: 완료
- 마지막으로 한 일: `.claude/`에 팀원 12·명령 11·스킬 8·도구(bin) 포함, 규칙 4개를 YOUP 경로로 정합, `infra/`에 YOUP 전용 compose(8서비스 + migrate)·Caddyfile·Dockerfile·키 생성 스크립트, 결정 0007
- 다음 한 걸음: task-001 모노레포 골격(pnpm · turbo · apps · packages) → task-002 Docker 실제 기동
- 열린 결정(사용자 확인 필요): 레포 Private 전환 · PR #2 병합
- 주의(이번 작업에서 알게 된 함정):
  - Supabase 공식 Postgres 이미지는 15·17만 있음 → 17 사용(결정 0007)
  - 앱 읽기(@youp/supabase)에는 PostgREST(rest)가 필요 — 기획서 6장 그림에 추가함
  - 이미지 빌드 전제(standalone·export·dist/index.js·lockfile)는 `infra/README.md` 표
  - 이 작업 환경에는 Docker 데몬이 없어 `compose config`까지만 검증
- SDLC 단계: 05 기술설계
- 담당 모델/역할: 팀장 · Opus 5.5
- 수정 파일: AGENTS.md, CLAUDE.md, README.md, .claude/**, infra/**, docs/YOUP_개발기획서.md, docs/decisions/0007, docs/diagrams/06·순서도.html, tasks/**
- 테스트 상태: compose config 통과 · migrate.sh(적용·재실행·실패 되돌림) 통과 · generate-keys JWT 서명 통과 · 컨테이너 기동 미실행
- 남은 작업: tasks/README.md 작업 표 채우기(기획서 14장 일정 기준)
