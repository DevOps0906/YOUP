# @youp/console — 기관 콘솔

Next.js 16 정적 빌드(`output: 'export'` → `out/`). 데이터는 모두 브라우저에서 `apps/api`를 호출한다(`@youp/core` 클라이언트, zod 계약 검증).
운영자는 집계·익명 ID만 본다. 5명 미만 집계(null)는 ‘5명 미만’으로 표시한다.

## 실행

```powershell
# 1) api (:8000) — 개발 중에는 AUTH_DEV_BYPASS=1
pnpm dev --filter=@youp/api
# 2) 콘솔 (:3001)
Copy-Item apps/console/.env.example apps/console/.env.local   # 값 채우기
pnpm --filter @youp/console dev
```

| 명령 | 내용 |
| --- | --- |
| `pnpm --filter @youp/console typecheck` | 타입 검사 |
| `pnpm --filter @youp/console build` | 정적 export → `apps/console/out` |

환경 변수는 `.env.example` 참고. `NEXT_PUBLIC_DEV_OPERATOR_ID`는 토큰이 없을 때만 쓰이는 개발 전용 값이다(mock 로그인을 쓰면 비워 둔다).

## 테스트 로그인 (mock, 명세 01 임시판)

1. api를 `AUTH_MOCK=1`로 띄운다(`GET /api/auth/config`가 `mode: 'mock'`을 돌려줘야 폼이 켜짐).
2. 콘솔 `/login`에서 테스트 계정 이름(기본 `operator1`, `[a-z0-9_-]{1,40}`)과 역할(관리자 admin · 담당자 manager · 보기 전용 viewer)을 골라 로그인한다. 같은 이름이면 같은 테스트 운영자다.
3. 토큰은 `localStorage`의 `youp.console.session`에 저장되고 만료되면 자동으로 지워진다. 고른 역할은 `youp.console.displayRole`에 **사이드바 표시용으로만** 저장한다(권한 판단은 api·DB).
4. `(main)` 화면과 `/m/approvals`는 세션이 없으면 `/login`으로 보낸다(클라이언트 가드). api가 401을 주면 세션을 지우고 `/login`으로 보낸다. 403(예: 보기 전용의 결정)은 화면에 ‘이 작업을 할 권한이 없어요.’로 보인다. `/kiosk/qr`은 기기 키 방식이라 가드가 없다.
5. 로그아웃: 사이드바 하단(모바일 승인함은 머리글 오른쪽) 버튼.

실제 로그인(Supabase Auth)으로 바꿀 때 바꿀 파일:

| 파일 | 바꿀 내용 |
| --- | --- |
| `src/features/auth/OperatorLogin.tsx` | mock 폼 → 실제 로그인. `session.set(..., mode: 'supabase')` |
| `src/lib/session.ts` | 표시용 역할(`displayRole`)을 실제 소속·역할 조회로 교체 |
| `src/features/auth/AuthGuard.tsx` | 토큰 갱신(refresh) 처리 추가 |
| `src/lib/api.ts` | 그대로(`getToken: session.getToken`). `devUserId` 제거 |
| `.env.example` | `NEXT_PUBLIC_DEV_OPERATOR_ID` 제거 |

## 화면 ↔ 경로 ↔ 명세

| 화면 | 경로 | 파일 | 명세 |
| --- | --- | --- | --- |
| 현황 | `/` | `src/app/(main)/page.tsx` → `features/console-approvals/Overview.tsx` | [11](../../docs/specs/11-console-approvals.md) |
| 승인함 | `/approvals` | `src/app/(main)/approvals/page.tsx` → `features/console-approvals/ApprovalsBoard.tsx` | [11](../../docs/specs/11-console-approvals.md) · [07](../../docs/specs/07-checkin.md) |
| 모바일 승인함 | `/m/approvals` | `src/app/m/approvals/page.tsx` (같은 `ApprovalsBoard`의 `compact`) | [11](../../docs/specs/11-console-approvals.md) |
| 현장 QR 화면 | `/kiosk/qr?site=<uuid>` | `src/app/kiosk/qr/page.tsx` → `features/checkin/KioskQr.tsx` | [07](../../docs/specs/07-checkin.md) |
| 음성 지원 | `/voice` | `src/app/(main)/voice/page.tsx` → `features/voice/VoiceOverview.tsx` (단계 V0~V2 · 정책 · 지표 자리 · 위기 연결(읽기 전용) · 동의 문구 듣기) | [13](../../docs/specs/13-voice.md) · UI 명세 6-5 |
| 키오스크 음성 안내 | `/kiosk/qr?site=` 하단 | `@youp/ui`의 `ListenButton`(`size="lg"`, 높이 56) — 탭할 때만 한 번 읽음 | [13](../../docs/specs/13-voice.md) · UI 명세 6-3 |
| 테스트 로그인 | `/login` | `src/app/login/page.tsx` → `features/auth/OperatorLogin.tsx` | 01(임시판) |
| 준비 중 | `/soon` | 사이드바의 나머지 7개 메뉴(행사·미션 ~ 감사 로그) | [11](../../docs/specs/11-console-approvals.md) · [12](../../docs/specs/12-reports-audit.md) |

- `src/lib/api.ts`: api 클라이언트 + `useApi` 훅(키 단위 재요청, 주기 갱신, 결정 후 `notifyDataChanged()`로 사이드바 배지·목록 갱신).
- 현황은 30초마다 다시 불러온다. 오늘 인증 수가 늘면 ‘방금 +N’ 배지를 5초 보인다. Realtime 구독은 Supabase 도입 후.
- 승인·반려·적립·유지는 모두 확인 단계를 한 번 거친다. 결정은 api → DB 함수(`decide_proposal`·`decide_hold`)가 감사 로그에 남긴다.

음성(V0)은 `@youp/ui`의 `ListenButton`(내부 `useSpeech`)이 브라우저 `speechSynthesis`로만 읽는다(서버 전송·녹음 없음, 말 빠르기 기본 0.95). 읽는 문장은 `src/lib/speechTransform.ts`(`toSpeechText`·`splitForSpeech`)를 `transform`으로 넘겨 바꾸고, 누를 때만 읽으며(자동·반복 재생 없음) 화면을 떠나면 멈춘다. 미지원 브라우저에서는 버튼을 숨긴다. `/voice`의 지표는 서버 데이터가 생기는 V1 전까지 ‘—’와 빈 상태만 보인다(가짜 숫자 없음).

## 키오스크(현장 QR) 사용법

1. 현장 태블릿(768×1024 기준)에서 `https://<콘솔 주소>/kiosk/qr/?site=<스팟 uuid>`를 연다.
2. 처음 한 번 기관에서 받은 **기기 키**를 입력한다. 키는 그 기기 `localStorage`(`youp.kiosk.deviceKey`)에만 저장되고 빌드·저장소에는 들어가지 않는다.
3. 화면은 `GET /api/kiosk/qr-token?site=`를 `x-kiosk-key` 헤더로 직접 호출하고(공용 클라이언트는 헤더를 못 넣음), 응답을 `KioskQrResponse`로 검증한다.
4. `expiresAt`에 맞춰 다음 토큰을 받아 다시 그린다(60초 주기). 실패하면 5초마다 재시도하고, 오프라인이면 안내를 띄운 뒤 연결되면 바로 다시 받는다.
5. 키가 틀리면(401/403) 저장된 키를 지우고 입력 화면으로 돌아간다. ‘기기 키 다시 입력’으로 직접 바꿀 수도 있다.
- QR 비밀값은 브라우저에 없다. 서버가 만든 `payload`만 `qrcode`로 SVG(약 400px, 남색 칸/흰 바탕)를 그린다.

## 시안과 다른 점

| 화면 | 다른 점 |
| --- | --- |
| 현황 | 시안의 LineChart·HBarChart·StackedBar·AiSuggestion 대신 지금 계약(`AdminOverviewResponse`)에 있는 값만: KPI 4개(오늘 인증·이번 주 참여자·승인 대기·보류 대기) + 주간 참여자·단계별 인증 막대(값 글자 함께). 차트 컴포넌트는 `packages/ui/charts` 생기면 교체 |
| 승인함 | ‘고쳐서 승인’(payload 편집 시트)과 ‘되돌리기’는 api 계약이 없어 빠짐. 버튼은 승인·반려 2개 + 확인 단계 |
| 승인함 | 처리된 제안(승인됨·반려됨) 카드는 목록에서 빠지고 상단 안내 문장으로만 알림(api가 `status=pending`만 돌려줌) |
| 모바일 승인함 | 시안의 LinkCard 없음. 같은 `ApprovalsBoard`를 카드형(`compact`)으로 |
| 현장 QR | StatTile(오늘 인증 수)·InviteCard 없음 — 키오스크용 집계 계약이 없음 |
| 음성 지원 · 키오스크 음성 안내 | 시안 아트보드(‘Console-Voice’, ‘Kiosk-Voice’) 전 구현 — UI 명세 6장이 정본. V0은 공용 `ListenButton`만 씀(‘읽는 중’ 글자 aria-live 포함). VoiceStatus·MicButton은 V1·V2에서 |
| 사이드바 | 범위 밖 7개 메뉴는 `/soon` ‘준비 중’ 페이지로 연결. ≤767px에서는 위로 쌓이는 가로 줄바꿈 목록 |
