# @youp/youth — 청년 앱

Next.js 16 정적 빌드(`output: 'export'` → `out/`). 데이터는 모두 클라이언트에서 `apps/api`를 부른다(`src/lib/api.ts`).

## 실행

1. `apps/api`를 :8000에 `AUTH_MOCK=1`로 띄운다.
2. `apps/youth/.env.example`을 `.env.local`로 복사한다(`NEXT_PUBLIC_DEV_USER_ID`는 비워 둔다).
3. `pnpm --filter @youp/youth dev` → http://localhost:3000 → 세션이 없으면 `/signup`으로 간다.
4. 빌드: `pnpm --filter @youp/youth build` (결과 `apps/youth/out`) · 타입: `pnpm --filter @youp/youth typecheck`

카메라·위치는 보안 출처(https 또는 localhost)에서만 동작한다. 휴대폰으로 확인하려면 https 터널을 쓴다.

## 테스트 로그인 (명세 01 임시판)

- `/signup`에서 제공사 버튼(카카오·네이버·Apple·Google)을 누르고 테스트 계정 이름(기본 `tester1`)·닉네임·연령대를 넣으면 `POST /api/auth/mock/login`으로 들어간다. 실제 소셜 계정과 연결되지 않는다.
- 같은 제공사 + 계정 이름이면 언제나 같은 사용자. 처음이면 서버가 준 가입 포인트를 보여 준 뒤 `/`로 간다.
- 버튼은 `GET /api/auth/config`의 `mode`가 `mock`일 때만 켜진다.
- 세션은 localStorage `youp.youth.session`(`src/lib/session.ts`). 만료된 토큰은 읽을 때 지워진다.
- 로그인이 필요한 화면(`(tabs)` 전체, `/event`)은 `AuthGuard`가 세션이 없으면 `/signup`으로 보낸다. api가 401을 주면 세션을 지우고 `/signup`으로(`handleAuthError` — `useApi`와 인증·출석·어땠나요? 쓰기에서 호출).
- 로그아웃: `/me` 하단 버튼.

실제 로그인(Supabase Auth)으로 바꿀 때 고칠 곳:
- `src/features/auth/SignupScreen.tsx` — mock 폼 대신 Supabase OAuth(`signInWithOAuth`) 호출, 테스트 안내·Tag 제거.
- `src/lib/session.ts` — Supabase 세션에서 토큰을 읽도록(또는 콜백에서 `session.set({ mode: 'supabase', … })`).
- `src/lib/api.ts` — `getToken` 자리는 그대로. `devUserId` 제거.
- 콜백 경로(`/signup/callback` 등) 추가, `.env.example`에 Supabase anon 키 이름 추가.

## 구조

- `src/app/**/page.tsx` — 경로 파일(얇게). 쿼리를 쓰는 화면은 `<Suspense>`로 감싼다.
- `src/features/<명세 slug>/` — 화면 로직.
- `src/components/` — 앱 전용 공통(TabBar · EventCard · 상태 화면).
- `src/lib/` — api 클라이언트 · 기기 ID · `useApi` · 날짜/표시 형식 · 오류 문구.

## 화면 ↔ 경로 ↔ 명세

| 화면 | 경로 | 기능 폴더 | 명세 |
| --- | --- | --- | --- |
| 소셜 로그인 가입 (테스트) | `/signup` | `auth` | [01](../../docs/specs/01-auth.md) |
| 첫 화면 (참여 전·후) | `/` | `home` | [02](../../docs/specs/02-home.md) |
| 오늘의 할 일 | `/today` | `recommend` | [04](../../docs/specs/04-recommend.md) |
| 탐색 · 행사 목록 | `/explore?stage=` | `explore` | [04](../../docs/specs/04-recommend.md) |
| 현장 미리보기 | `/event?id=` | `preview` | [05](../../docs/specs/05-preview.md) |
| QR 인증 | `/checkin` | `checkin` | [07](../../docs/specs/07-checkin.md) |
| 출석 도장 | `/checkin/attendance?checkin=&points=&title=` | `attendance` | [08](../../docs/specs/08-attendance.md) |
| 어땠나요? | `/checkin/done?id=` | `feedback` | [09](../../docs/specs/09-feedback-next-step.md) |
| 포인트 · 원장 | `/me/points` | `points` | [10](../../docs/specs/10-points-coupons.md) |
| 내 정보 · 출석 캘린더 | `/me` | `me` | [08](../../docs/specs/08-attendance.md) |
| 기록 (준비 중) | `/diary` | `diary` | [09](../../docs/specs/09-feedback-next-step.md) |

## 시안과 다른 점 (이번 구현)

- QR 인증: ‘인증되면’ 버튼 없음 — 성공하면 출석 도장 화면으로 자동 이동. 실패 안내(만료·거리·이미 인증·현장 QR 아님·위치 권한) 화면 추가. 카메라를 못 쓰면 QR 내용 직접 입력.
- 적립 보류(`status: 'held'`)면 포인트 대신 ‘적립 확인 중’만 보인다.
- 첫 화면: 관심 칩·오늘의 방식(명세 02의 Supabase 직접 저장)과 MBTI 배너는 로그인(명세 01) 연결 뒤에 붙인다. 지금은 참여 전·후 문구 + 오늘의 할 일 미리보기 + 잔액 링크.
- 탐색: 검색·종류 필터·지도 없이 단계 필터와 목록만.
- 다음 걸음(`/checkin/next`)·추천 이유(`/today/why`)·적립 확인 중 상세(`/me/points/hold`)·쿠폰·다이어리는 이번 범위 밖. `/diary`는 ‘곧 열려요’ 빈 상태.
- 시안에 없는 빈·불러오는 중·오류 상태는 UI 명세 5장 공통 규칙(한 문장 + 다음 행동 / 카드 자리표시 / 다시 시도)으로 만들었다.
