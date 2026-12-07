# 0010. 실행 구성은 Supabase 공식 이미지 + Caddy 입구 하나로 간다

- 상태: 채택 (2026-12-07)

## 배경
기획서 2-1·6장은 "Docker Compose 7컨테이너 + Caddy · Postgres 16"으로 적었다. 실제 compose를 쓰면서 두 가지가 어긋났다.
- 앱·콘솔의 읽기는 `@youp/supabase` → RLS(6-1장)인데, 이 호출이 가는 `/rest/v1`은 PostgREST 컨테이너가 있어야 동작한다. 6장 그림에는 없었다.
- Supabase 공식 Postgres 이미지는 15와 17만 낸다(16 없음). 2026-12-07 기준 공식 self-hosting compose의 기본값은 17.

## 결정
`infra/docker-compose.yml` 하나로 다음 8개 서비스를 띄운다(+ 일회성 `migrate`).

| 서비스 | 이미지 | 하는 일 |
|---|---|---|
| caddy | caddy:2.11-alpine | 유일한 외부 입구. HTTPS 자동 · Kong 대신 경로 라우팅 |
| api | 직접 빌드 (`apps/api`) | Route Handlers · DB 함수 호출 |
| ai-worker | 직접 빌드 (`workers/ai`) | 수집·미리보기·추천·리포트 cron |
| dashboard-web | 직접 빌드 (`apps/console` 정적) | 기관 콘솔 웹 |
| auth | supabase/gotrue | 카카오 로그인 |
| rest | postgrest/postgrest | 앱·콘솔 읽기 (RLS) — **추가** |
| realtime | supabase/realtime | 콘솔 실시간 카운터·승인함 |
| db | supabase/postgres **17** | Postgres + pgvector |

- Kong·Studio·Storage·Edge Functions·Analytics는 쓰지 않는다(기능 명세에 필요한 곳이 없다).
- 네트워크 3개: `front`(입구↔서비스, 내부 전용) · `data`(db, 내부 전용) · `egress`(밖으로 나가야 하는 caddy·api·ai-worker·auth만).
- 마이그레이션은 `packages/db/supabase/migrations`를 `migrate`가 순서대로 한 번씩 적용하고 `youp_meta.schema_migrations`에 기록한다.
- `infra/docker/`(NOMAD docker 모듈)는 FastAPI 전제라 실행하지 않고, 보안 원칙(비루트·읽기 전용·권한 제거·내부 네트워크·키 분리)만 따른다.

## 메모
- 로컬 테스트 DB(`pnpm db:reset`)도 17로 맞춘다. 0001 마이그레이션은 16에서 검증했고, 17에서 다시 돌려 본다(task-001 완료 조건).
- 기관 서버 설치형도 같은 compose를 쓴다(기획서 15장).
