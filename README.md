# YOUP

문화예술로 나서고, 동네에서 이어지는 첫걸음 — 청년 앱 · 기관 콘솔 · AI 에이전트.

지금 이 레포에는 문서 · DB · AI 코딩 팀 설정 · 실행 구성(Docker)이 있습니다. 앱 코드는 기획서 3-3의 순서대로 추가합니다.

## 진행 현황 (2026-12-07 기준)

| 영역 | 상태 | 위치 |
| --- | --- | --- |
| 기획 · UI 명세 · 기능 명세 12개 · 결정 7개 | ✅ 완료 | `docs/` |
| DB 초기 마이그레이션 (40테이블 · RLS · 포인트 함수) | ✅ 실제 Postgres에서 검증 | `packages/db/` |
| AI 코딩 팀 (팀장 + 팀원 12, 명령 11, 스킬 8) | ✅ 구성 | `AGENTS.md` · `CLAUDE.md` · `.claude/` · `.codex/` · `.gemini/` |
| 실행 구성 (Docker Compose 8서비스 + migrate) | 🟡 작성·설정 검증 완료, 실제 기동은 task-002 | `infra/` |
| 청년 앱 · 기관 콘솔 · api · ai-worker 코드 | ⬜ 대기 (task-001부터) | `apps/` · `workers/` · `packages/` |

## 콘텐츠 바로가기

| 먼저 읽기 | 위치 |
| --- | --- |
| 개발 기획서 | [`docs/YOUP_개발기획서.md`](docs/YOUP_개발기획서.md) |
| UI 디자인 명세 (시안 기준) | [`docs/design/UI_디자인_명세.md`](docs/design/UI_디자인_명세.md) |
| 기능 명세 | [`docs/specs/`](docs/specs/) |
| 결정 기록 | [`docs/decisions/`](docs/decisions/) |
| DB | [`packages/db/`](packages/db/) |
| AI 코딩 규칙 (모든 도구 공통) | [`AGENTS.md`](AGENTS.md) |
| AI 코딩 팀 운영 (Claude Code) | [`.claude/nomad/TEAM.md`](.claude/nomad/TEAM.md) |
| 실행 환경 (Docker) | [`infra/README.md`](infra/README.md) |
| 작업 표 · 현재 상태 | [`tasks/README.md`](tasks/README.md) · [`tasks/NOW.md`](tasks/NOW.md) |
| 시안 | 청년 앱 https://claude.ai/artifact/PgB6FNTymF51QxACWKJBdB · 기관 콘솔 https://claude.ai/artifact/82yyUMYhPciBp3Stzxunvt |
