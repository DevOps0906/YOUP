# AGENTS.md — YOUP

> 모든 AI 코딩 도구(Claude Code · ChatGPT Codex · Gemini CLI · OpenCode · Cursor)가 읽는 **단일 정본**. 80줄 이내로 유지한다.
> 영역별 상세 규칙은 `.claude/rules/*.md`(7장 표), 기획 근거는 `docs/`.

## 1. 무엇인가
청년이 오늘 할 수 있는 작은 문화 활동 하나로 집 밖 첫걸음을 떼고, 동네 참여로 이어지게 하는 앱 + 기관 콘솔 + AI 에이전트. 기획 정본: `docs/YOUP_개발기획서.md` · UI 정본: `docs/design/UI_디자인_명세.md`(디자인 시안 기준).

## 2. 스택 (작업 시 최신 stable 확인 후 버전 고정 — 기획서 2-1장)
| 영역 | 선택 | 위치 |
|---|---|---|
| 청년 앱 | Next.js 16 정적 빌드 → Capacitor 8 · React 19 · TypeScript · Tailwind · shadcn/ui | `apps/youth` |
| 기관 콘솔 | Next.js 16 정적 빌드 → 웹 먼저, Tauri 2(9주 차) | `apps/console` |
| API | Next.js 16 Route Handlers (서버 전용, LLM·service_role 키는 여기와 worker에만) | `apps/api` |
| AI 작업 | ai-worker (수집·미리보기·추천·리포트 cron) | `workers/ai` |
| DB·인증 | self-hosted Supabase (Postgres 17 · pgvector · RLS · Auth · PostgREST · Realtime) | `packages/db` |
| 공통 | `@youp/core`(zod 계약) · `@youp/ui`(시안 토큰) · `@youp/supabase` · `@youp/config` | `packages/*` |
| 실행 | Docker Compose 8서비스(caddy 입구 하나) · 보안 원칙은 `infra/docker`(NOMAD docker 모듈) | `infra/` |

## 3. 명령 (모노레포 골격 생성 후 확정 — 지금은 예정값)
| 목적 | 명령 |
|---|---|
| 설치 | `pnpm install` |
| 개발 서버 | `pnpm dev --filter=@youp/youth` · `--filter=@youp/console` · `--filter=@youp/api` |
| 린트 · 타입 · 테스트 | `pnpm turbo run lint typecheck test --affected` |
| DB 초기화 · 검증 | `pnpm db:reset` → `packages/db/tests/test_smoke.sql` |
| E2E | `pnpm e2e` (Playwright) |
| 서버 실행 (infra/) | `sh scripts/generate-keys.sh` → `docker compose --env-file env/.env -f docker-compose.yml -f docker-compose.dev.yml up -d` |
| 마이그레이션 적용 | `docker compose --env-file env/.env --profile tools run --rm migrate` |
긴 출력 명령은 `.claude/nomad/bin/q <명령>`으로 실행한다.

## 4. 절대 규칙 (위반 = 리뷰 🔴)
- 비밀(API 키 · service_role · 결제 키)은 저장소·클라이언트 번들·로그에 넣지 않는다. `.env.example`에 이름만.
- 모든 테이블 RLS. 적용된 마이그레이션 파일은 수정하지 않고 새 번호 파일로 추가한다.
- 금액은 정수(원). 결제·차감 요청에는 멱등 키.
- UI는 반응형 3구간(~767 / 768~1199 / 1200~), 색·크기는 토큰만(hex·px 직접 금지).
- 문서·커밋·화면 문구는 한국어, 코드 식별자는 영어.
- 새 의존성은 `secscan license`로 확인(GPL·AGPL 거부).
- 포인트·인증·쿠폰은 DB 함수(`award_points` 등)로만. 앱·콘솔 코드에서 금액 계산·service_role 사용 금지.
- 앱·콘솔은 정적 빌드: Server Actions 금지, 동적 경로 `[id]` 대신 `?id=` 쿼리 경로.
- 화면은 디자인 시안 그대로. 바꾸려면 시안 먼저 고치고 PR에 아트보드 링크.
- 청년 화면에 ‘고립’·진단 표현 금지. 설문은 추천 조건으로만, 기관에는 집계(5명 미만 숨김)만.

## 5. 문서 지도 (필요한 장만 읽는다)
`docs/YOUP_개발기획서.md`(정본) · `docs/design/UI_디자인_명세.md` · `docs/specs/01~12`(기능 명세 = 작업 단위) · `docs/decisions/`(결정 기록) · `docs/diagrams/*.mmd` · `packages/db/supabase/migrations/` · `tasks/README.md`(작업 표)·`NOW.md`(현재 상태)

## 6. 작업 방식
작업은 `tasks/README.md`의 순서대로 하나씩. 작업 표의 위험도(낮음/보통/높음)가 담당 모델(Claude: haiku/sonnet/opus)과 검증 수준을 정한다. 작업마다 근거 명세(`docs/specs/NN`)의 수용 기준과 완료 기준을 지키고, 실행으로 확인한 뒤 커밋한다.
커밋: `[task-NNN] 요약` + 본문(무엇을 · 확인 방법). PR은 `main` 대상, 화면 PR은 시안 스크린샷 첨부.
Claude Code 팀(팀장·팀원 모델·위임 규격): `.claude/nomad/TEAM.md` · 팀원 `.claude/agents/` · 명령 `.claude/commands/` · 스킬 `.claude/skills/` · 도구 `.claude/nomad/bin/`.

## 7. 영역 규칙 · 도구별 로드 (규칙 정본은 `.claude/rules/` 한 곳)
아래 경로의 파일을 만들거나 고치기 **전에** 해당 규칙 파일을 읽는다. Claude Code는 `paths:` 조건으로 자동 로드하므로 다시 읽지 않는다.
| 작업 경로 | 규칙 파일 |
|---|---|
| `apps/youth/**` · `apps/console/**` · `packages/ui/**` | `.claude/rules/web.md` |
| `apps/api/**` · `workers/**` · `packages/core/**` | `.claude/rules/api.md` |
| `packages/db/**` | `.claude/rules/db.md` |
| `docs/**` | `.claude/rules/docs.md` |
| `infra/**` | `infra/README.md` · `infra/docker/SECURITY.md` |
- 읽지 않는 파일: `.env*` · lock 파일 · `node_modules/` · `.next/` · `dist/` · `build/` · `coverage/` (Claude는 `.claude/settings.json`, Gemini는 `.geminiignore`가 강제, ChatGPT Codex는 이 줄로 지킨다).
- 새 규칙 파일을 추가하면 이 표에도 한 줄 추가한다.

## 8. Codex 네이티브 팀
- 주 모델은 gpt-6.1-sol, 부 모델은 사용자가 확인한 지원 ID로만 지정한다. 초기 설정은 비활성이다.
- `nomad-os codex init . --worker-model <ID>` 적용 후 새 세션에서 시작하고 `nomad-os codex check .`로 검사한다.
- nomad_scout/designer/builder/tester/reviewer, 부 작업 최대 3개·깊이 1. 소유 파일을 명시하고 타인의 변경을 되돌리지 않는다.
- 위험도 낮음·보통은 부 모델 팀원, 높음은 주 모델이 설계 확정 후 직접 구현하거나 좁혀 맡기고 reviewer·tester 검증.
- 설정 검사와 실제 모델 실행은 별개다. 운영 지침: `.claude/nomad/CODEX_TEAM.md`.
