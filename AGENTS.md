# AGENTS.md — YOUP

> 모든 AI 코딩 도구(Claude Code · ChatGPT Codex · Gemini CLI · OpenCode · Cursor)가 읽는 **단일 정본**. 80줄 이내로 유지한다.
> 영역별 상세 규칙은 `.claude/rules/*.md`(7장 표), 기획 근거는 `docs/`.

## 1. 무엇인가
청년이 문화예술로 첫걸음을 떼도록 돕는 청년 앱 · 기관 콘솔 · AI 에이전트. 기획 정본: `docs/YOUP_개발기획서.md` · UI: `docs/design/UI_디자인_명세.md` · 기능: `docs/specs/NN-*.md`.

## 2. 스택 (기획서 2-1 기준, 작업 시 최신 stable 확인 후 버전 고정)
| 영역 | 선택 | 위치 |
|---|---|---|
| 모노레포 | Node.js 24 LTS · pnpm 11 · Turborepo 2.11 | 루트 |
| 청년 앱 | Next.js 16 정적 빌드(`output: 'export'`) · React 19 · TS · Tailwind · shadcn/ui → Capacitor 8 | `apps/youth` |
| 기관 콘솔 | 같은 스택 정적 빌드 · 웹 먼저, Tauri 2(9주 차) | `apps/console` |
| API | Next.js 16 Route Handlers · zod 계약(`@youp/core`) · service_role은 여기와 worker에만 | `apps/api` |
| AI | Node worker · Claude API · OpenAI 임베딩(1536) | `workers/ai` |
| DB·인증 | self-hosted Supabase(Postgres 16 + pgvector · Auth · Realtime) | `packages/db` |
| 컨테이너 | Docker Compose (nomad-docker-module 개조) | `infra/docker` |

## 3. 명령 (코드 골격 생성 전에는 DB 명령만 동작)
| 목적 | 명령 |
|---|---|
| 설치 · 개발 서버 | `pnpm install` · `pnpm dev --filter=@youp/youth` |
| 린트 · 타입 · 테스트 | `pnpm lint` · `pnpm typecheck` · `pnpm test` · `pnpm e2e` |
| DB 마이그레이션 + SQL 테스트 | `infra/docker/scripts/db-test.ps1` (bash: `db-test.sh`) |
| 컨테이너 문법 확인 | `docker compose -f infra/docker/compose.yml --profile db --profile core config -q` |
NOMAD 전역 설치 시 긴 출력 명령은 `~/.claude/nomad/bin/q <명령>`으로 실행한다.

## 4. 절대 규칙 (위반 = 리뷰 🔴)
- 비밀(LLM 키 · service_role · QR 비밀값)은 저장소·클라이언트 번들·로그에 넣지 않는다. `.env.example`에 이름만.
- 앱·콘솔(`apps/youth`·`apps/console`·`@youp/supabase`)은 anon 키만. service_role은 `apps/api`·`workers/ai`에만.
- 포인트·인증·쿠폰 쓰기는 DB 함수(`award_points`·`do_checkin`·`redeem_coupon` 등)로만. 앱 코드에서 포인트 금액을 계산하지 않는다.
- 모든 개인 테이블 RLS, 운영자는 집계 뷰만(5명 미만 숨김). 적용된 마이그레이션은 수정하지 않고 새 번호(`NNNN_설명.sql`)로 추가.
- 화면 앱은 정적 빌드: Server Actions 금지, 동적 경로 `[id]` 대신 쿼리 경로(`/event?id=`).
- UI는 시안 토큰만(새 색·크기 금지). 터치 44px · 대비 4.5:1.
- ‘고립’·진단 표현 금지. LLM은 원문 일시·장소·비용·포인트를 바꾸지 못한다(숫자·판정은 코드).
- 음성: 원본 녹음은 저장·로그 금지(처리 후 폐기), 소리로만 결정(인증·적립·신청) 금지, 읽는 문장은 `toSpeechText` (명세 13 · ADR 0007).
- 문서·커밋·화면 문구는 한국어, 코드 식별자는 영어. 새 의존성은 라이선스 확인(GPL·AGPL 거부).

## 5. 문서 지도 (필요한 장만 읽는다)
`docs/YOUP_개발기획서.md`(3장 구조 · 6장 아키텍처 · 7장 DB · 8장 API · 9장 AI · 11장 보안 · 14장 일정) · `docs/specs/01~13`(수용 기준) · `docs/decisions/0001~0007`(ADR) · `docs/design/UI_디자인_명세.md` · `docs/diagrams/*.mmd` · `infra/docker/README.md` · `tasks/README.md`(작업 표) · `tasks/NOW.md`(현재 상태)

## 6. 작업 방식
작업은 `tasks/README.md`의 순서대로 하나씩. 명세 1개 = 기능 폴더 1개 = PR 1개(기능 폴더명 = 명세 slug). 작업 표의 위험도(낮음/보통/높음)가 담당 모델(Claude: haiku/sonnet/opus)과 검증 수준을 정한다. 수용 기준을 테스트로 확인한 뒤 커밋한다.
브랜치 `feat/07-checkin-qr` · 커밋 Conventional Commits(`feat(youth): …`) + 본문에 `[task-NNN]`과 확인 방법.

## 7. 영역 규칙 · 도구별 로드 (규칙 정본은 `.claude/rules/` 한 곳)
아래 경로의 파일을 만들거나 고치기 **전에** 해당 규칙 파일을 읽는다. Claude Code는 `paths:` 조건으로 자동 로드하므로 다시 읽지 않는다.
| 작업 경로 | 규칙 파일 |
|---|---|
| `apps/youth/**` · `apps/console/**` · `packages/ui/**` | `.claude/rules/web.md` |
| `apps/api/**` · `packages/core/**` | `.claude/rules/api.md` |
| `packages/db/**` | `.claude/rules/db.md` |
| `workers/ai/**` | `.claude/rules/ai.md` |
| `infra/**` | `.claude/rules/infra.md` |
| `docs/**` | `.claude/rules/docs.md` |
- 읽지 않는 파일: `.env*` · lock 파일 · `node_modules/` · `.next/` · `out/` · `dist/` · `build/` · `coverage/` (Claude는 `.claude/settings.json`, Gemini는 `.geminiignore`가 강제, 나머지 도구는 이 줄로 지킨다).
- 새 규칙 파일을 추가하면 이 표에도 한 줄 추가한다.

## 8. Codex 네이티브 팀
- 주 모델은 gpt-6.1-sol, 부 모델은 사용자가 확인한 지원 ID로만 지정한다. 초기 설정은 비활성이다.
- `nomad-os codex init . --worker-model <ID>` 적용 후 새 세션에서 시작하고 `nomad-os codex check .`로 검사한다.
- nomad_scout/designer/builder/tester/reviewer, 부 작업 최대 3개·깊이 1. 소유 파일을 명시하고 타인의 변경을 되돌리지 않는다.
- 위험도 낮음·보통은 부 모델 팀원, 높음은 주 모델이 설계 확정 후 직접 구현하거나 좁혀 맡기고 reviewer·tester 검증.
- 설정 검사와 실제 모델 실행은 별개다. 운영 지침: NOMAD `global/nomad/CODEX_TEAM.md`.
