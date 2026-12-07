# @youp/api

청년 앱·기관 콘솔이 부르는 서버 API (Next.js 16 Route Handlers). 포인트·인증·결정은 전부 DB 함수(`do_checkin`·`stamp_attendance`·`submit_feedback`·`decide_*`)가 하고, 이 앱은 인증 확인·QR 토큰 검증·응답 모양 맞추기만 한다. 요청·응답 형태는 `@youp/core/contracts`.

## 실행

1. `apps/api/.env.example`을 `apps/api/.env.local`로 복사해 값을 채운다 (저장소에 올리지 않는다).
2. DB 준비: `infra/docker/scripts/db-test.ps1` (0001 마이그레이션 + seed).
3. `pnpm --filter @youp/api dev` → http://localhost:8000 (`GET /healthz`).

| 명령 | 내용 |
| --- | --- |
| `pnpm --filter @youp/api typecheck` | 타입 검사 |
| `pnpm --filter @youp/api test` | 단위 테스트 (QR 토큰 · 개발 우회 · 오류 매핑 · 추천 규칙) |
| `TEST_DATABASE_URL=… pnpm --filter @youp/api test` | + DB 통합 테스트 (한 트랜잭션 안에서 돌고 rollback) |
| `pnpm --filter @youp/api build` | standalone 빌드 (빌드 시점에 DB 값 불필요) |

## 엔드포인트

| 경로 | 인증 | 하는 일 | DB |
| --- | --- | --- | --- |
| `GET /api/auth/config` · `POST /api/auth/mock/*` | 없음 | 로그인 방식 · 테스트 로그인 (아래 절) | `profiles` · `org_members` · `award_points` |
| `GET /api/me` | 청년 | 닉네임 · 단계 · 잔액 · 오늘 인증/출석 여부 | `profiles` · `point_balances` |
| `GET /api/recommend` | 청년 | 오늘의 할 일 1~3개 (저장분 `stored`, 없으면 규칙 `rules`) | `recommendations` · `candidate_events` |
| `GET /api/events?stage=` | 청년 | 게시된 진행 중·예정 행사 | `events` |
| `GET /api/events/:id/preview` | 청년 | 원문 값 + 승인된 미리보기 + 내 동네 기준 이동 | `event_previews` · `travel_estimates` |
| `POST /api/checkin` | 청년 | HMAC 토큰 검증 → 인증 · 적립(또는 보류) | `do_checkin` |
| `GET /api/kiosk/qr-token?site=` | 기기 키 | 현장 QR 토큰 (60초) | `qr_sites` |
| `POST /api/attendance` | 청년 | 출석 도장 +50P (하루 1회) | `stamp_attendance` |
| `GET /api/me/attendance?month=YYYY-MM` | 청년 | 출석 캘린더 | `attendance` |
| `POST /api/feedback` | 청년 | 어땠나요? +50P | `submit_feedback` |
| `GET /api/me/points` | 청년 | 잔액 · 30일 안 소멸 예정 · 원장 50건 · 보류 | `points_ledger` · `point_holds` |
| `GET /api/admin/overview` | 운영자 | 오늘 인증 수 · 주별 참여(5명 미만 null) · 단계별 · 대기 건수 | 집계 뷰 · `org_live_counters` |
| `GET /api/admin/holds` | 운영자 | 보류 목록 (익명 ID = HMAC-SHA256(`ANON_ID_SECRET`, user_id) 앞 8자) | `point_holds` |
| `POST /api/admin/holds/:id` | 운영자 | `{release}` 적립 · 유지 | `decide_hold` |
| `GET /api/admin/proposals?status=pending` | 운영자 | 승인함 | `agent_proposals` |
| `POST /api/admin/proposals/:id` | 운영자 | `{approve}` 승인 · 반려 | `decide_proposal` |

오류는 모두 `{ "error": { "code", "message" } }` (code = `ErrorCode`, message = 화면 문구). DB 오류 상세·SQL은 서버 로그에만 남긴다. 같은 인증에 피드백을 두 번 보내면 `ALREADY_SUBMITTED`(409).

## 환경 변수

| 이름 | 내용 |
| --- | --- |
| `DATABASE_URL` | Postgres 접속 문자열 (서버 전용) |
| `SUPABASE_JWT_SECRET` | Supabase JWT 서명 비밀값 (HS256) |
| `AUTH_DEV_BYPASS` | `1`이면 개발 우회 (production에서는 항상 꺼짐) |
| `CORS_ORIGINS` | 허용 origin 콤마 목록 |
| `KIOSK_DEVICE_KEYS` | 현장 QR 화면 기기 키 콤마 목록 (임시) |
| `ANON_ID_SECRET` | 보류 목록 익명 ID용 HMAC 키. production에서 없으면 오류, 개발에서는 경고 후 고정 개발용 값 |
| `AUTH_MOCK` | `1`이면 테스트용 mock 로그인 켬 (production에서는 항상 꺼짐) |

## 인증

- `Authorization: Bearer <Supabase 세션 JWT>` — HS256(`SUPABASE_JWT_SECRET`), `role=authenticated`, `sub` = 사용자 ID.
- JWT는 `aud=authenticated`, `exp`·`sub`가 있어야 한다. 탈퇴(`profiles.deleted_at`)한 사용자는 청년 경로에서 401.
- 운영자 API는 `org_members`에 행이 있어야 한다(없으면 403). 여러 기관 소속이면 가장 먼저 등록된 기관 기준. 보류·승인함 **결정**은 admin·manager만(viewer 403). 다른 기관의 보류·제안을 결정하려 하면 404.
- **개발 우회**: `AUTH_DEV_BYPASS=1`이고 `NODE_ENV`가 `production`이 아닐 때만 `x-dev-user: <uuid>` 헤더를 사용자로 인정한다. Bearer 헤더가 있으면 우회하지 않는다.

```bash
curl -H "x-dev-user: 11111111-1111-1111-1111-111111111111" http://localhost:8000/api/me
curl -H "x-kiosk-key: <KIOSK_DEVICE_KEYS 중 하나>" "http://localhost:8000/api/kiosk/qr-token?site=<qr_sites.id>"
```

## 테스트 로그인(mock)

명세 01의 임시판. 실제 카카오·네이버·Apple·Google 로그인(Supabase Auth) 전까지 앱·콘솔을 테스트하기 위한 것이다.

| 경로 | 인증 | 하는 일 |
| --- | --- | --- |
| `GET /api/auth/config` | 없음 | `{ mode: 'mock' \| 'supabase', providers }` |
| `POST /api/auth/mock/login` | 없음 | 청년 로그인 (처음이면 프로필 생성 + 가입 포인트 `award_points`) |
| `POST /api/auth/mock/operator` | 없음 | 운영자 로그인 (이름순 첫 기관에 `orgRole` upsert) |

- **켜는 법**: `.env.local`에 `AUTH_MOCK=1` + `SUPABASE_JWT_SECRET`. `NODE_ENV=production`이면 `AUTH_MOCK=1`이어도 꺼지고, 꺼져 있을 때 mock 경로는 404.
- **계정 규칙**: 사용자 id = `sha256('youp-mock:<kind>:<provider>:<account>')` 앞 32 hex를 uuid 형식으로. kind는 `youth`/`operator`(운영자는 provider 자리에 `mock`)라서 같은 account라도 청년·운영자는 다른 사용자. 같은 입력이면 언제나 같은 사용자.
- 청년 프로필 기본값: 닉네임 `테스트<account 앞 8자>`, 연령대 `25-29`, 동네는 `neighborhoodId`(없으면 이름순 첫 동네)와 그 기관. 탈퇴한 사용자는 401.
- **토큰**: HS256(`SUPABASE_JWT_SECRET`), `sub`·`role=authenticated`·`aud=authenticated`·`iss=youp-mock`·`app_metadata.provider=mock`, 7일. 다른 경로는 Supabase JWT와 똑같이 검증한다.
- 로그인마다 `audit_log`에 `auth.mock_login`을 남긴다.

```bash
curl -X POST -H "content-type: application/json" -d '{"provider":"kakao","account":"minji"}' http://localhost:8000/api/auth/mock/login
curl -X POST -H "content-type: application/json" -d '{"account":"center","orgRole":"manager"}' http://localhost:8000/api/auth/mock/operator
```

**실제 로그인으로 바꿀 때 지울 것**: `src/app/api/auth/mock/` 폴더, `src/server/mock-auth.ts`, `src/server/mock-auth.test.ts`, `src/server/services/mock-auth.ts`, `src/server/services/mock-auth.integration.test.ts`, `env.ts`의 `AUTH_MOCK`·`mockAuthEnabled`, `.env.example`의 `AUTH_MOCK`, 이 절. `/api/auth/config`는 `mode: 'supabase'`만 돌려주도록 남긴다.

## QR

- 내용: `youp:c:<site>:<step>:<token>` (`@youp/core/domain`의 `formatQrPayload`), step = floor(epoch초/60).
- token = base64url(HMAC-SHA256(`qr_sites.secret`, `"<site>:<step>"`)) 앞 12자. 서버는 토큰을 먼저 확인(QR_INVALID)하고, step이 현재 ±1단계 밖이면 QR_EXPIRED.
- 위치 50m · 같은 스팟 하루 1회 · 같은 기기 규칙은 `do_checkin`이 판정한다.

## 임시 결정

- **pg 직접 접근**: Supabase REST 대신 `pg` Pool(`DATABASE_URL`)로 DB 함수를 부른다(서버 전용 = service_role 권한). RLS를 거치지 않으므로 개인 행 쿼리에는 user_id 조건을 직접 건다. 운영자 경로는 트랜잭션 안에서 `request.jwt.claim.sub`를 설정해 `decide_*`·집계 뷰의 `auth.uid()`가 운영자를 가리키게 한다.
- **키오스크 키**: `x-kiosk-key`가 `KIOSK_DEVICE_KEYS` 중 하나면 모든 스팟의 토큰을 준다. 0002 마이그레이션의 `kiosk_devices`(기기별 토큰·스팟 묶음·폐기)로 바꾼다.
- **포인트 응답값**: DB 함수가 돌려준 값 대신 실제 원장 행(`points_ledger`)의 금액을 읽어 돌려준다(하루 상한 반영).
