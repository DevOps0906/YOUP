# infra — YOUP 실행 환경

근거: `docs/YOUP_개발기획서.md` 6장 · `docs/decisions/0010-docker-compose.md`

## 구성
```
infra/
├─ docker-compose.yml        # 8개 서비스 + 일회성 migrate (운영 기준)
├─ docker-compose.dev.yml    # 로컬: 포트를 127.0.0.1에만 (입구 8000 · DB 54322)
├─ caddy/Caddyfile           # 입구 라우팅: /auth/v1 · /rest/v1 · /realtime/v1 · /api · 콘솔
├─ env/.env.example          # 변수 이름만. 실제 값은 env/.env (커밋 금지)
├─ db/init/*.sql             # Supabase 공식 DB 초기화 스크립트 (Apache-2.0, 수정 없음)
├─ db/migrate.sh             # packages/db 마이그레이션을 순서대로 한 번씩 적용
├─ realtime/                 # Supabase 공식 realtime 진입 스크립트
├─ images/                   # api · ai-worker · dashboard-web Dockerfile
├─ scripts/generate-keys.sh  # env/.env 생성 (비밀값·JWT)
└─ docker/                   # NOMAD docker 모듈 0.1.0 — 보안 원칙 참고용, 직접 실행·수정하지 않음
```

| 서비스 | 공개 | 네트워크 | 키 |
|---|---|---|---|
| caddy | 80·443 (로컬 127.0.0.1:8000) | front · egress | — |
| api | ✕ | front · data · egress | anon · service_role |
| ai-worker | ✕ | front · data · egress | service_role · LLM |
| dashboard-web | ✕ | front | anon(빌드 시 공개 값) |
| auth · rest · realtime | ✕ | front · data (auth만 egress) | JWT 비밀값 |
| db | ✕ (로컬만 127.0.0.1:54322) | data | — |

## 실행 (infra/ 에서)
```bash
sh scripts/generate-keys.sh                                              # 처음 한 번 → env/.env
docker compose --env-file env/.env -f docker-compose.yml -f docker-compose.dev.yml up -d db auth rest realtime caddy
docker compose --env-file env/.env --profile tools run --rm migrate      # 마이그레이션 적용
```
- 앱 코드가 생기면(task-001 이후) `up -d`로 api·ai-worker·dashboard-web까지 함께 띄운다.
- 로컬에서 앱·콘솔은 `pnpm dev`로 띄우고 Supabase URL은 `http://localhost:8000`, 키는 `env/.env`의 `ANON_KEY`.
- 운영: `env/.env`에서 `SITE_ADDRESS`를 도메인으로, `PUBLIC_URL`을 `https://도메인`으로 바꾸고 dev 파일 없이 실행.

## 로컬 개발: pnpm dev + 로컬 Supabase (2026-12-07 확인)
api는 `pnpm dev`(8000)로 띄우므로 입구(caddy) 포트는 54321로 바꾸고, Supabase 서비스만 띄운다. 저장소 루트의 Git Bash 기준.

| 순서 | 명령 | 하는 일 |
|---|---|---|
| 1 | `cd infra && sh scripts/generate-keys.sh` | `env/.env` 생성 (처음 한 번, 값은 출력 안 함) |
| 2 | `HTTP_PORT=54321 docker compose --env-file env/.env -f docker-compose.yml -f docker-compose.dev.yml -p youp-supabase up -d --wait db auth rest realtime` | Postgres 17 · Auth · PostgREST · Realtime |
| 3 | `MSYS_NO_PATHCONV=1 HTTP_PORT=54321 docker compose --env-file env/.env -f docker-compose.yml -f docker-compose.dev.yml -p youp-supabase --profile tools run --rm migrate` | 마이그레이션 0001~ 적용 (적용한 것은 건너뜀) |
| 4 | `for f in packages/db/supabase/seed.sql apps/api/demo/seed-demo.sql apps/api/demo/seed-demo-*.sql; do docker exec -i youp-supabase-db-1 psql -q -U postgres -d postgres -v ON_ERROR_STOP=1 --single-transaction < $f; done` (루트에서) | 시드 + 시연 데이터 (선택) |
| 5 | `apps/api/.env.local`: `DB_MODE=postgres` · `DATABASE_URL=postgres://postgres:<POSTGRES_PASSWORD>@127.0.0.1:54322/postgres` · `SUPABASE_JWT_SECRET=<JWT_SECRET>` · `AUTH_MOCK=1` · `CORS_ORIGINS` · `KIOSK_DEVICE_KEYS` · `ANON_ID_SECRET` | api를 Supabase DB에 연결 (`.env.local`이 `.env.development`의 메모리 DB보다 우선) |
| 6 | `pnpm --filter @youp/api dev` 재시작 → `node apps/api/demo/smoke.mjs` | 흐름 점검 |

- mock 로그인 토큰도 Supabase와 같은 `JWT_SECRET`으로 서명하므로 PostgREST·Realtime이 같은 토큰을 받아들인다. 실제 소셜 로그인은 task-009.
- 처음부터 다시: `... -p youp-supabase down -v` 후 2부터.
- 실제 적용에서 찾아 고친 것: `db/init/roles.sql`(없는 functions 역할 건너뜀) · `0004`(이미 발행된 테이블 중복 추가) · `0006`(pgcrypto가 `extensions` 스키마에 있어 쿠폰 교환 함수 실패).

## 앱이 지켜야 할 전제 (이게 없으면 이미지 빌드가 실패한다)
| 대상 | 전제 |
|---|---|
| `apps/api` | `next.config.ts`: `output: 'standalone'` · `outputFileTracingRoot` = 저장소 루트 · `GET /api/healthz` |
| `apps/console` | `output: 'export'` → `apps/console/out` |
| `workers/ai` | 패키지 이름 `@youp/ai-worker` · 빌드 결과 `workers/ai/dist/index.js` |
| 루트 | `pnpm-lock.yaml` 커밋 (`--frozen-lockfile`) |

## 검증 상태 (2026-12-07)
- ✅ `docker compose config` — 기본·dev 모두 통과, 공개 포트는 127.0.0.1만(dev)
- ✅ `db/migrate.sh` — 로컬 Postgres에서 적용·재실행(건너뜀)·실패 시 되돌림 확인
- ✅ `generate-keys.sh` — JWT 서명 검증 통과, 두 번째 실행은 덮어쓰지 않고 멈춤, 파일 권한 600
- ✅ db · auth · rest · realtime 실제 기동(healthy), 마이그레이션 0001~0006 적용, 시드·시연 데이터, api 흐름 점검 19단계 + 기능 점검 33단계 통과 (2026-12-07)
- ⏳ caddy 입구 · api/ai-worker/dashboard-web 이미지 빌드는 아직 미확인

## 보안 원칙 (infra/docker/SECURITY.md를 따른다)
- 외부 공개는 caddy 하나. db는 인터넷에 닿지 않는 `data` 네트워크에만.
- service_role 키는 api·ai-worker에만. 앱·콘솔 빌드에는 anon 키만.
- 직접 빌드한 이미지는 비루트(uid 10001) · 읽기 전용 · 권한 전부 제거.
- 이미지 태그는 확인일과 함께 고정하고, 운영 배포 전 `@sha256` digest로 바꾼다.
