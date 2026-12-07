# YOUP 개발 기획서 (실무 개발판)

> 문화예술로 나서고, 동네에서 이어지는 첫걸음 · 청년 앱 + 기관 콘솔 + AI 에이전트
> 버전 2.0 · 2026-12-07 · 레포 구조(모노레포) 기준으로 다시 정리했습니다. UI는 디자인 시안을 기준으로 합니다.

| 문서 | 위치 |
| --- | --- |
| 이 기획서 | `docs/YOUP_개발기획서.md` |
| UI 디자인 명세 (시안 기준) | [`docs/design/UI_디자인_명세.md`](design/UI_디자인_명세.md) |
| 기능 명세 13개 | `docs/specs/01~13-*.md` (5장) |
| 결정 기록 7개 | `docs/decisions/0001~0007-*.md` |
| 다이어그램 원본 9개 | `docs/diagrams/*.mmd` · [순서도 페이지](https://claude.ai/artifact/RcqEhK7qN7GHaXsqcW3KvK) |
| DB | `packages/db/supabase/migrations/0001_init.sql` · `seed.sql` · `tests/` |
| 시안 | [청년 앱 25화면](https://claude.ai/artifact/PgB6FNTymF51QxACWKJBdB) · [기관 콘솔 11화면](https://claude.ai/artifact/82yyUMYhPciBp3Stzxunvt) |

---

## 1. 한눈에 보기

| 항목 | 내용 |
| --- | --- |
| 문제 | 거의 집에만 있는 청년 2.4%(2022) → 5.2%(2024). 첫 활동 앞의 다섯 문턱: 정보 · 심리 · 불확실성 · 비용 · 계기 |
| 해결 | 오늘 할 일 1~3개(계기) · 현장 미리보기(불확실성·심리) · 이동 비용(비용) · 어땠나요?→다음 걸음(지속) |
| 사용자 | 청년(앱) · 청년센터·청년미래센터 운영자(콘솔) · 제휴 상점(쿠폰 PIN) |
| 측정 | ① 30일 내 첫 참여 25% 이상 ② 다음 단계로 간 비율 ③ 보상 끝난 뒤 이어진 참여 |
| 지키는 선 | ‘고립’이라는 말 쓰지 않기 · 설문은 추천 조건으로만 · 기관은 집계만 · 단계 강요 금지 |
| 범위 | 구축 12주 + 파일럿 12주 · 1개 생활권 · 청년 300명 · 2,949만 원 |

---

## 2. 개발 방식

| 원칙 | 내용 | 결정 기록 |
| --- | --- | --- |
| 레포 하나 | 앱·콘솔·api·ai-worker·공통 패키지를 모노레포로 | [0001](decisions/0001-monorepo.md) |
| 계약 먼저 | 마이그레이션 → 자동 타입 → API 규칙(zod) → mock. 고정되면 앱·콘솔·서버 동시 진행 | |
| 기능 하나씩 끝까지 | 명세 1개 = 기능 폴더 = PR. 앱 화면 → API → DB → 콘솔 반영까지 한 번에 | |
| AI는 두 번째 | 규칙 기반으로 핵심 흐름 완성 후 RAG를 얹고 숫자로 비교 | [0005](decisions/0005-ai-after-core-loop.md) |
| 콘솔은 웹 먼저 | 같은 정적 빌드를 웹으로, Tauri는 키오스크·알림이 필요한 곳만 | [0002](decisions/0002-console-web-first.md) |
| 정적 빌드 | 앱·콘솔은 `output: 'export'`, 동적 값은 쿼리 경로 | [0003](decisions/0003-static-export-query-routes.md) |
| 포인트는 DB 함수로만 | 적립·인증·쿠폰은 service_role DB 함수, 읽기는 RLS 직접 | [0004](decisions/0004-points-in-db-functions.md) |
| UI는 시안 기준 | 토큰·컴포넌트·화면 구성은 시안 값 그대로 | [0006](decisions/0006-ui-follows-design.md) |

### 2-1. 기술 기준 (2026-12-07 확인)

| 영역 | 선택 | 메모 |
| --- | --- | --- |
| 런타임 · 패키지 | Node.js 24 LTS · pnpm 11 (Corepack) | |
| 모노레포 | Turborepo 2.11 | `turbo run … --affected` |
| 웹 프레임워크 | Next.js 16.5 (App Router) · React 19 · TypeScript | 12월 15일 16.5.x 보안 패치 예정 → 당일 반영 |
| 스타일 · 컴포넌트 | Tailwind CSS · shadcn/ui · lucide-react | 시안 토큰을 preset으로 |
| 앱 감싸기 | Capacitor 8 | v7 지원 종료(12월 8일). iOS는 Swift Package Manager (CocoaPods 중앙 저장소 읽기 전용) |
| 데스크톱 감싸기 | Tauri 2.12 | 9주 차부터, 자동 업데이트·서명 |
| DB · 인증 · 실시간 | self-hosted Supabase (Postgres 16 + pgvector, Auth, Realtime) | |
| 서버 실행 | Docker Compose 7컨테이너 + Caddy | |
| AI | Claude API · OpenAI API (임베딩 1536차원) · LangChain은 필요할 때만 | 구조화 출력 + 코드 검증 |
| 테스트 | Vitest · Playwright · Maestro · pgTAP | |
| 감시 | Sentry · Turborepo/컨테이너 로그 | |

---

## 3. 레포 구조

```
youp/
├─ apps/
│  ├─ youth/                     # 청년 앱 · Next.js 16 정적 빌드 → Capacitor 8
│  │  ├─ src/app/
│  │  │  ├─ (auth)/signup/       #  가입
│  │  │  ├─ (tabs)/              #  하단 탭 5개 화면 묶음
│  │  │  │  ├─ page.tsx          #  홈 = 첫 화면 '/'
│  │  │  │  ├─ today/  explore/  checkin/  diary/  me/
│  │  │  ├─ survey/{mbti,life,status}/
│  │  │  └─ event/{,cost,applied}/   # /event?id= (정적 빌드라 쿼리 경로)
│  │  ├─ src/features/           # auth home survey recommend explore preview
│  │  │                          # travel-cost applications checkin attendance
│  │  │                          # feedback points coupons diary me
│  │  ├─ src/lib/                # Capacitor 연동 (카메라·위치·푸시)
│  │  ├─ android/  ios/          # 6주 차 `cap add` (iOS는 SPM)
│  │  ├─ capacitor.config.ts
│  │  └─ next.config.ts          # output: 'export'
│  ├─ console/                   # 기관 콘솔 · 정적 빌드 → 웹 먼저, Tauri 2 (9주 차)
│  │  ├─ src/app/
│  │  │  ├─ (main)/              #  page(현황) approvals events ladder points
│  │  │  │                       #  surveys agents reports audit
│  │  │  ├─ m/approvals/         #  모바일 승인함
│  │  │  └─ kiosk/qr/            #  현장 QR 화면
│  │  ├─ src/features/
│  │  └─ src-tauri/              # 9주 차
│  └─ api/                       # Next.js 16 Route Handlers → Docker
│     ├─ src/app/api/            # auth checkin attendance feedback redeem survey mbti
│     │                          # recommend travel-cost applications next-step
│     │                          # coupons points kiosk account admin/*
│     ├─ src/server/             # DB 함수 호출 · HMAC · 외부 API 클라이언트
│     └─ Dockerfile
├─ workers/ai/                   # ai-worker → Docker
│  ├─ src/jobs/                  # collect preview recommend report weekly-bonus expiry-notice
│  ├─ src/agents/                # 오케스트레이터 · 권한 등급
│  ├─ src/prompts/               # 프롬프트 + 출력 JSON 스키마
│  └─ src/eval/                  # 골든 셋 · 금지어
├─ packages/
│  ├─ db/                        # @youp/db
│  │  ├─ supabase/migrations/0001_init.sql
│  │  ├─ supabase/seed.sql
│  │  ├─ tests/                  # test_prelude.sql · test_smoke.sql
│  │  └─ src/types.gen.ts        # 자동 생성
│  ├─ core/                      # @youp/core · contracts(zod) · client · domain
│  ├─ ui/                        # @youp/ui · 시안 토큰 · 컴포넌트 · 차트
│  ├─ supabase/                  # @youp/supabase · anon 키 클라이언트
│  └─ config/                    # @youp/config · tsconfig · eslint · tailwind preset
├─ infra/                        # docker-compose(.dev).yml · caddy/ · env/.env.example · scripts/
├─ docs/
│  ├─ YOUP_개발기획서.md         # 이 문서
│  ├─ design/UI_디자인_명세.md
│  ├─ specs/01~12-*.md
│  ├─ decisions/0001~0006-*.md
│  └─ diagrams/*.mmd
├─ e2e/{web,mobile}/             # Playwright · Maestro
├─ .github/                      # workflows · CODEOWNERS · PR 템플릿
├─ CLAUDE.md
├─ turbo.json  pnpm-workspace.yaml  package.json  README.md
```

### 3-1. 의존 방향

```mermaid
flowchart LR
  classDef app fill:#E2F2EF,stroke:#09796D,color:#1B2435
  classDef con fill:#EAF0FA,stroke:#1F5BD8,color:#1B2435
  classDef srv fill:#FFFFFF,stroke:#13254A,color:#1B2435
  classDef pkg fill:#F4F6FA,stroke:#68717F,color:#1B2435
  Y["apps/youth"]:::app
  C["apps/console"]:::con
  A["apps/api"]:::srv
  W["workers/ai"]:::srv
  UI["@youp/ui"]:::pkg
  CO["@youp/core"]:::pkg
  SB["@youp/supabase<br/>anon 키만"]:::pkg
  DB["@youp/db<br/>마이그레이션 · 타입"]:::pkg
  CF["@youp/config"]:::pkg
  Y --> UI
  Y --> CO
  Y --> SB
  C --> UI
  C --> CO
  C --> SB
  A --> CO
  A --> DB
  W --> CO
  W --> DB
  UI --> CF
  CO --> DB
  SB --> DB
```

- 앱끼리는 서로 import하지 않습니다. `packages`는 `apps`를 모릅니다. ESLint 경계 규칙으로 CI에서 막습니다.
- `service_role` 키는 `apps/api`와 `workers/ai`에만. `@youp/supabase`는 anon 키만 씁니다.
- 화면 경로(`app/`)는 얇게, 기능(`features/`)에 몰아넣습니다. 앱·콘솔이 같이 쓰게 되면 `packages/ui`로 올립니다.

### 3-2. 이름 규칙

| 대상 | 규칙 | 예 |
| --- | --- | --- |
| 패키지 | `@youp/이름` | `@youp/ui`, `@youp/youth` |
| 기능 폴더 | 명세 slug와 같게 | `features/checkin` ↔ `specs/07-checkin.md` |
| 브랜치 | `feat/07-checkin-qr`, `fix/…`, `chore/…` | |
| 커밋 | Conventional Commits | `feat(youth): QR 실패 안내 추가` |
| 마이그레이션 | `NNNN_설명.sql` | `0002_console_views.sql` |
| 릴리스 태그 | 앱별 | `youth-v1.3.0`, `console-v0.8.0` |

### 3-3. 단계별로 만들기

| 시점 | 만드는 것 |
| --- | --- |
| 1주 차 | `apps/youth` · `apps/api` · `packages/{db,ui,config}` · `infra/docker-compose` · `ci.yml` · `CLAUDE.md` |
| 2주 차 | `apps/console`(웹) · `packages/{core,supabase}` |
| 5주 차 | `workers/ai` · `e2e/web` |
| 6주 차 | `apps/youth/{android,ios}` · `release-youth.yml` |
| 9주 차 | `apps/console/src-tauri` · `release-console.yml` · `e2e/mobile` |

---

## 4. UI 디자인 — 시안 기준

**디자인 시안이 기준입니다.** 상세 값은 [UI 디자인 명세](design/UI_디자인_명세.md)에 있습니다. 여기에는 개발에 바로 필요한 요약만 둡니다.

| 항목 | 청년 앱 | 기관 콘솔 |
| --- | --- | --- |
| 시안 | [https://claude.ai/artifact/PgB6FNTymF51QxACWKJBdB](https://claude.ai/artifact/PgB6FNTymF51QxACWKJBdB) | [https://claude.ai/artifact/82yyUMYhPciBp3Stzxunvt](https://claude.ai/artifact/82yyUMYhPciBp3Stzxunvt) |
| 주요색 | `#09796D` 청록 · 연한 `#E2F2EF` | `#1F5BD8` 파랑 · 연한 `#EAF0FA` |
| 강조 블록 | 남색 `#13254A` (잔액·결과·배너) | 남색 사이드바 |
| 바탕 | `#F6F7FA` · 카드 흰색 + 1px `#D9DEE7` | `#F4F6FA` |
| 경고·보너스 | `#8A4B00` on `#FDEBD0` | 같음 (L2 태그) |
| 글꼴 | Pretendard · 제목 22 / 본문 15 | Pretendard · 제목 32→26→22 / 본문 16→15 |
| 둥글기 | 카드 16 · 버튼 12 · 칩 20 | 카드 16 · 버튼 10 |
| 아이콘 | lucide-react 선 아이콘 | 같음 |

### 4-1. 청년 앱 화면 → 경로

| # | 시안 | 경로 | 기능 폴더 | 명세 | 우선 |
| --- | --- | --- | --- | --- | --- |
| 1 | [소셜 로그인 가입](https://claude.ai/artifact/PgB6FNTymF51QxACWKJBdB#artboard-Signup) | `/signup` | `auth` | [01](specs/01-auth.md) | Must |
| 2 | [첫 화면 (참여 전)](https://claude.ai/artifact/PgB6FNTymF51QxACWKJBdB#artboard-Home) | `/` | `home` | [02](specs/02-home.md) | Must |
| 3 | [MBTI 성향 테스트 · 시작](https://claude.ai/artifact/PgB6FNTymF51QxACWKJBdB#artboard-MbtiTest) | `/survey/mbti` | `survey` | [03](specs/03-survey-mbti.md) | Should |
| 3-1 | [MBTI 문항 (5 / 12)](https://claude.ai/artifact/PgB6FNTymF51QxACWKJBdB#artboard-MbtiQuestion) | `/survey/mbti (question 단계)` | `survey` | [03](specs/03-survey-mbti.md) | Should |
| 3-2 | [MBTI 결과 · 추천 반영](https://claude.ai/artifact/PgB6FNTymF51QxACWKJBdB#artboard-MbtiResult) | `/survey/mbti (result 단계)` | `survey` | [03](specs/03-survey-mbti.md) | Should |
| 4 | [생활 설문 10문항](https://claude.ai/artifact/PgB6FNTymF51QxACWKJBdB#artboard-Survey) | `/survey/life` | `survey` | [03](specs/03-survey-mbti.md) | Should |
| 5 | [오늘의 할 일 3개](https://claude.ai/artifact/PgB6FNTymF51QxACWKJBdB#artboard-Today) | `/today` | `recommend` | [04](specs/04-recommend.md) | Must |
| 5-1 | [추천 이유 보기](https://claude.ai/artifact/PgB6FNTymF51QxACWKJBdB#artboard-WhyRec) | `/today/why?id=` | `recommend` | [04](specs/04-recommend.md) | Should |
| 6 | [탐색 · 행사 목록](https://claude.ai/artifact/PgB6FNTymF51QxACWKJBdB#artboard-Explore) | `/explore` | `explore` | [04](specs/04-recommend.md) | Should |
| 7 | [현장 미리보기](https://claude.ai/artifact/PgB6FNTymF51QxACWKJBdB#artboard-Detail) | `/event?id=` | `preview` | [05](specs/05-preview.md) | Must |
| 8 | [이동 비용 · 2단계 활동](https://claude.ai/artifact/PgB6FNTymF51QxACWKJBdB#artboard-TravelCost) | `/event/cost?id=` | `travel-cost` | [06](specs/06-travel-cost.md) | Must |
| 8-1 | [신청 완료](https://claude.ai/artifact/PgB6FNTymF51QxACWKJBdB#artboard-Applied) | `/event/applied?id=` | `applications` | [06](specs/06-travel-cost.md) | Could |
| 9 | [QR 인증](https://claude.ai/artifact/PgB6FNTymF51QxACWKJBdB#artboard-QR) | `/checkin` | `checkin` | [07](specs/07-checkin.md) | Must |
| 10 | [출석 캘린더 · 도장 → 적립](https://claude.ai/artifact/PgB6FNTymF51QxACWKJBdB#artboard-Attendance) | `/checkin/attendance` | `attendance` | [08](specs/08-attendance.md) | Must |
| 11 | [참여 인증 완료 · 어땠나요?](https://claude.ai/artifact/PgB6FNTymF51QxACWKJBdB#artboard-CheckinDone) | `/checkin/done?id=` | `feedback` | [09](specs/09-feedback-next-step.md) | Must |
| 12 | [다음 걸음 추천](https://claude.ai/artifact/PgB6FNTymF51QxACWKJBdB#artboard-NextStep) | `/checkin/next` | `feedback` | [09](specs/09-feedback-next-step.md) | Should |
| 13 | [첫 화면 (참여 후)](https://claude.ai/artifact/PgB6FNTymF51QxACWKJBdB#artboard-HomeAfter) | `/ (참여 후 상태)` | `home` | [02](specs/02-home.md) | Must |
| 14 | [적립 확인 중](https://claude.ai/artifact/PgB6FNTymF51QxACWKJBdB#artboard-PointHold) | `/me/points/hold?id=` | `points` | [07](specs/07-checkin.md) | Could |
| 15 | [포인트 · 원장 내역](https://claude.ai/artifact/PgB6FNTymF51QxACWKJBdB#artboard-Wallet) | `/me/points` | `points` | [10](specs/10-points-coupons.md) | Must |
| 15-1 | [쿠폰 교환](https://claude.ai/artifact/PgB6FNTymF51QxACWKJBdB#artboard-Exchange) | `/me/coupons` | `coupons` | [10](specs/10-points-coupons.md) | Should |
| 15-2 | [쿠폰 패스](https://claude.ai/artifact/PgB6FNTymF51QxACWKJBdB#artboard-CouponPass) | `/me/coupons/pass?id=` | `coupons` | [10](specs/10-points-coupons.md) | Should |
| 16 | [기록 · 문화 다이어리](https://claude.ai/artifact/PgB6FNTymF51QxACWKJBdB#artboard-Diary) | `/diary` | `diary` | [09](specs/09-feedback-next-step.md) | Should |
| 17 | [내 정보 · 출석 캘린더](https://claude.ai/artifact/PgB6FNTymF51QxACWKJBdB#artboard-Me) | `/me` | `me` | [08](specs/08-attendance.md) | Must |
| 18 | [월 1회 상태 체크](https://claude.ai/artifact/PgB6FNTymF51QxACWKJBdB#artboard-StatusCheck) | `/survey/status` | `survey` | [03](specs/03-survey-mbti.md) | Could |
| 19 | [설정 · 알림 · 개인정보](https://claude.ai/artifact/PgB6FNTymF51QxACWKJBdB#artboard-Settings) | `/me/settings` | `me` | [01](specs/01-auth.md) | Should |

### 4-2. 기관 콘솔 화면 → 경로

| # | 시안 | 경로 | 기능 폴더 | 명세 | 우선 |
| --- | --- | --- | --- | --- | --- |
| 1 | [현황](https://claude.ai/artifact/82yyUMYhPciBp3Stzxunvt#artboard-Overview) | `/` | `dashboard` | [11](specs/11-console-approvals.md) | Must |
| 2 | [승인함](https://claude.ai/artifact/82yyUMYhPciBp3Stzxunvt#artboard-Approvals) | `/approvals` | `approvals` | [11](specs/11-console-approvals.md) | Must |
| 3 | [행사·미션](https://claude.ai/artifact/82yyUMYhPciBp3Stzxunvt#artboard-Events) | `/events` | `events` | [11](specs/11-console-approvals.md) | Must |
| 4 | [단계·사다리 설정](https://claude.ai/artifact/82yyUMYhPciBp3Stzxunvt#artboard-Ladder) | `/ladder` | `ladder` | [11](specs/11-console-approvals.md) | Should |
| 5 | [포인트·예산](https://claude.ai/artifact/82yyUMYhPciBp3Stzxunvt#artboard-Points) | `/points` | `points` | [12](specs/12-reports-audit.md) | Must |
| 6 | [설문 응답 집계](https://claude.ai/artifact/82yyUMYhPciBp3Stzxunvt#artboard-SurveyAgg) | `/surveys` | `surveys` | [12](specs/12-reports-audit.md) | Should |
| 7 | [AI 에이전트](https://claude.ai/artifact/82yyUMYhPciBp3Stzxunvt#artboard-Agents) | `/agents` | `agents` | [12](specs/12-reports-audit.md) | Should |
| 8 | [성과 리포트](https://claude.ai/artifact/82yyUMYhPciBp3Stzxunvt#artboard-Report) | `/reports` | `reports` | [12](specs/12-reports-audit.md) | Must |
| 9 | [감사 로그](https://claude.ai/artifact/82yyUMYhPciBp3Stzxunvt#artboard-Audit) | `/audit` | `audit` | [12](specs/12-reports-audit.md) | Must |
| 10 | [모바일 승인함](https://claude.ai/artifact/82yyUMYhPciBp3Stzxunvt#artboard-MobileApprovals) | `/m/approvals` | `approvals` | [11](specs/11-console-approvals.md) | Should |
| 11 | [현장 QR 화면](https://claude.ai/artifact/82yyUMYhPciBp3Stzxunvt#artboard-QrDisplay) | `/kiosk/qr?site=` | `kiosk` | [07](specs/07-checkin.md) | Must |
| 12 | 유저 관리 (시안 없음, UI 명세 5장) | `/users` | `users` | [11](specs/11-console-approvals.md) | Should |

### 4-3. 시안과 구현이 다른 핵심 네 곳

| 시안 | 구현 |
| --- | --- |
| MBTI가 아트보드 3개 (시작·문항·결과) | 경로 하나 `/survey/mbti` 안의 단계 |
| 다음 걸음 화면의 탭 3개 | 탭 없음. 사용자가 남긴 답 1개에 맞는 내용만 |
| 쿠폰 패스 ‘직원 확인 · 사용 처리’ 버튼 | 상점 PIN 4자리 입력 시트 (청년 혼자 처리 불가) |
| QR 화면 ‘인증되면’ 버튼 | 인증 성공 시 자동 이동 + 실패 3종 안내 화면 추가 |

나머지 차이와 빈 상태·로딩·오류 규칙은 UI 디자인 명세 5장에 있습니다.

---

## 5. 기능 명세 (docs/specs)

| # | 명세 | 화면 | 일정 |
| --- | --- | --- | --- |
| 01 | [가입 · 계정](specs/01-auth.md) | 소셜 로그인 가입 · 설정 · 알림 · 개인정보 | 1~2주 |
| 02 | [첫 화면 (오늘은 어떻게 즐기고 싶나요?)](specs/02-home.md) | 첫 화면 (참여 전) · 첫 화면 (참여 후) | 3~4주 |
| 03 | [MBTI 성향 테스트 · 생활 설문 · 월 1회 상태 체크](specs/03-survey-mbti.md) | MBTI 성향 테스트 · 시작 · MBTI 문항 (5 / 12) · MBTI 결과 · 추천 반영 · 생활 설문 10문항 · 월 1회 상태 체크 · 콘솔 설문 응답 집계 | 7~8주 |
| 04 | [오늘의 할 일 · 추천 이유 · 탐색](specs/04-recommend.md) | 오늘의 할 일 3개 · 추천 이유 보기 · 탐색 · 행사 목록 · 콘솔 AI 에이전트 | 3~4주(규칙) · 5~6주(RAG) |
| 05 | [현장 미리보기](specs/05-preview.md) | 현장 미리보기 · 콘솔 행사·미션 | 3~4주(수동 입력) · 5~6주(AI 초안) |
| 06 | [이동 비용 · 신청](specs/06-travel-cost.md) | 이동 비용 · 2단계 활동 · 신청 완료 | 7~8주 |
| 07 | [QR 인증 · 현장 QR 화면 · 적립 보류](specs/07-checkin.md) | QR 인증 · 적립 확인 중 · 콘솔 현장 QR 화면 · 콘솔 승인함 | 3~4주 |
| 08 | [출석 도장 · 내 정보 캘린더](specs/08-attendance.md) | 출석 캘린더 · 도장 → 적립 · 내 정보 · 출석 캘린더 | 3~4주 |
| 09 | [어땠나요? · 다음 걸음 · 문화 다이어리](specs/09-feedback-next-step.md) | 참여 인증 완료 · 어땠나요? · 다음 걸음 추천 · 기록 · 문화 다이어리 · 콘솔 단계·사다리 설정 | 7~8주 |
| 10 | [포인트 · 쿠폰](specs/10-points-coupons.md) | 포인트 · 원장 내역 · 쿠폰 교환 · 쿠폰 패스 · 콘솔 포인트·예산 | 7~8주 |
| 11 | [기관 콘솔 · 현황 · 승인함 · 행사 · 단계](specs/11-console-approvals.md) | 콘솔 현황 · 콘솔 승인함 · 콘솔 모바일 승인함 · 콘솔 행사·미션 · 콘솔 단계·사다리 설정 | 2주(웹 골격) · 3~6주 |
| 12 | [포인트·예산 · 설문 집계 · AI 에이전트 · 리포트 · 감사 로그](specs/12-reports-audit.md) | 콘솔 포인트·예산 · 콘솔 설문 응답 집계 · 콘솔 AI 에이전트 · 콘솔 성과 리포트 · 콘솔 감사 로그 | 7~8주 |
| 13 | [AI 음성 지원 · 음성으로 듣기 · 음성 소감 · 음성 길잡이](specs/13-voice.md) | 오늘의 할 일 · 현장 미리보기 · 어땠나요? · 내 정보(음성 설정) | V0 3~4주 · V1 7~8주 · V2 M2 이후 |

명세마다 목표 · 시안 링크 · 작업 위치 · 수용 기준 · API · DB · 예외 · 테스트 · 완료 기준이 들어 있습니다. **명세 1개 = PR 1개(또는 2~3개로 쪼갬)** 단위로 일합니다.

---

## 6. 아키텍처

```mermaid
flowchart LR
  classDef client fill:#EAF0FA,stroke:#1F5BD8,color:#1B2435
  classDef svc fill:#FFFFFF,stroke:#13254A,color:#1B2435
  classDef ext fill:#F4F6FA,stroke:#68717F,color:#1B2435

  subgraph CL["사용 화면"]
    Y["청년 앱<br/>Capacitor Android/iOS"]:::client
    T["기관 콘솔<br/>Tauri 데스크톱"]:::client
    M["모바일 승인함"]:::client
    QR["현장 QR 화면"]:::client
  end
  subgraph DC["docker compose up"]
    CA["caddy<br/>HTTPS 프록시"]:::svc
    API["api<br/>Next.js 서버"]:::svc
    AU["auth<br/>소셜 로그인 (Supabase Auth)"]:::svc
    RT["realtime<br/>구독"]:::svc
    DB[("db<br/>Postgres + pgvector")]:::svc
    AI["ai-worker<br/>추천·수집·리포트"]:::svc
    DW["dashboard-web<br/>콘솔 웹 화면"]:::svc
  end
  subgraph EX["외부 연동"]
    P1["문화포털 · 공공데이터 API"]:::ext
    P2["구청·문화재단 공지"]:::ext
    P3["카카오 로그인 · 지도"]:::ext
    P4["대중교통 경로 API"]:::ext
    P5["LLM API (Claude · OpenAI)"]:::ext
  end
  Y --> CA
  T --> CA
  M --> CA
  QR --> CA
  CA --> API
  CA --> AU
  CA --> RT
  CA --> DW
  API --> DB
  AU --> DB
  RT --> DB
  AI --> DB
  AI --> P1
  AI --> P2
  AI --> P5
  API --> P4
  AU --> P3
```

### 6-1. 데이터 흐름 규칙

| 종류 | 경로 | 예 |
| --- | --- | --- |
| 읽기 | 앱·콘솔 → `@youp/supabase` → RLS | 내 원장, 캘린더, 오늘의 할 일, 행사 목록 |
| 포인트·인증이 걸린 쓰기 | 앱 → `apps/api` → DB 함수 (service_role) | QR 인증, 출석, 쿠폰, 피드백, 설문 완료 |
| 운영자 읽기 | 콘솔 → 집계 뷰 (5명 미만 숨김) | 현황, 설문 집계, 리포트 |
| 운영자 결정 | 콘솔 → api → `decide_*()` | 승인함, 보류 |
| 실시간 | realtime → 콘솔 (Supabase 전에는 api SSE, [ADR 0009](decisions/0009-console-live-sse-then-realtime.md)) | `org_live_counters`, `agent_proposals` |

```mermaid
sequenceDiagram
  autonumber
  participant Q as 현장 QR 화면
  participant App as 청년 앱 (Capacitor)
  participant API as api 컨테이너
  participant DB as db (Postgres)
  participant RT as realtime
  participant C as 기관 콘솔 (Tauri)
  Q->>Q: 60초마다 HMAC 토큰 새로 그림
  App->>API: POST /checkin (토큰, 위치, 기기 ID)
  API->>API: HMAC 검증 · 토큰 시간 단계 확인
  API->>DB: do_checkin(user, site, step, lat, lng, device)
  DB->>DB: 50m 확인 · 같은 스팟 하루 1회 · 같은 기기 규칙
  alt 정상
    DB->>DB: award_points 참여 + 첫 참여 보너스 (한 트랜잭션)
  else 의심
    DB->>DB: point_holds 보류 (L1) · audit_log
  end
  DB-->>API: checkin_id, status, points
  API-->>App: 출석 캘린더로 이동
  App->>API: POST /attendance
  API->>DB: stamp_attendance(user) · +50P (하루 1회)
  DB->>RT: org_live_counters 변경
  RT-->>C: 현황 숫자 실시간 반영 (개인 정보 없음)
```

---

## 7. 데이터베이스 (packages/db)

- `0001_init.sql`: 테이블 40 · 집계 뷰 7 · 함수 16 · RLS 정책. **Postgres 16 + pgvector에서 적용·검증 완료** (`tests/test_smoke.sql`: 이중 적립, 중복 인증, 만료 토큰, 50m 밖, 이중 출석, 잔액 부족, 하루 상한, 같은 기기 보류, 감사 로그 삭제 불가, 청년·운영자 권한 분리).
- `seed.sql`: MBTI 12 · 생활 설문 10 · 상태 체크 3 문항(앱 시안과 같은 원본), 포인트 규칙, 요금표, 에이전트 권한, 시연 생활권.
- CI가 빈 Postgres에 마이그레이션 전체를 적용하고 테스트를 돌립니다. 마이그레이션이 바뀌면 `types.gen.ts`를 다시 생성합니다.

### 7-1. 0002 마이그레이션 (시안·명세를 맞추다 나온 추가분)

| 추가 | 이유 | 명세 |
| --- | --- | --- |
| 뷰 `v_org_holds` (익명 ID) | 운영자가 보류 건을 개인 식별 없이 결정 | 11 |
| 뷰 `v_org_ledger_recent` (해시 4자리) | 콘솔 포인트 화면의 원장 표 | 12 |
| 테이블 `org_budgets` | 보상 재원(기관 사업비·상점 분담·ESG) | 12 |
| 컬럼 `partners.pin_hash` + 시도 제한 | 쿠폰 사용 처리 | 10 |
| 테이블 `kiosk_devices` | 현장 QR 화면 기기 인증 | 07 |
| 컬럼 `point_holds.appealed_at` | 청년의 확인 요청 | 07 |

```mermaid
erDiagram
  orgs ||--o{ neighborhoods : "생활권"
  orgs ||--o{ org_members : "운영자"
  orgs ||--o{ events : "운영"
  orgs ||--o{ org_links : "상담사 링크"
  orgs ||--o{ partners : "제휴"
  orgs ||--o{ agent_proposals : "승인함"
  orgs ||--o{ audit_log : "기록"
  profiles }o--|| orgs : "소속"
  profiles }o--o| neighborhoods : "동네"
  profiles ||--o{ survey_responses : "응답"
  profiles ||--o| mbti_results : "성향"
  profiles ||--o| user_preferences : "선호"
  profiles ||--o| user_taste_embeddings : "취향 벡터"
  profiles ||--o{ recommendations : "오늘의 할 일"
  profiles ||--o{ checkins : "인증"
  profiles ||--o{ attendance : "출석"
  profiles ||--o{ points_ledger : "원장"
  profiles ||--o| point_balances : "잔액"
  profiles ||--o{ coupon_issues : "쿠폰"
  surveys ||--o{ survey_questions : "문항"
  survey_questions ||--o{ survey_responses : "답"
  venues ||--o{ events : "장소"
  event_sources ||--o{ events : "원문"
  events ||--o| event_previews : "미리보기"
  events ||--o| event_embeddings : "임베딩"
  events ||--o{ qr_sites : "QR 스팟"
  qr_sites ||--o{ checkins : "인증"
  checkins ||--o| attendance : "도장"
  checkins ||--o| feedback : "어땠나요"
  checkins ||--o{ point_holds : "보류"
  partners ||--o{ coupons : "쿠폰"
  coupons ||--o{ coupon_issues : "발급"
  points_ledger ||--o| coupon_issues : "차감"
  agents ||--o{ agent_permissions : "권한"
  agents ||--o{ agent_proposals : "제안"
  agents ||--o{ agent_runs : "실행"

  profiles {
    uuid id PK
    text nickname
    text age_band
    smallint today_mode
    smallint current_stage
    bool suggest_next
  }
  events {
    uuid id PK
    smallint stage
    smallint burden_score
    int cost_won
    int reward_points
    event_status status
  }
  checkins {
    uuid id PK
    bigint token_step
    int distance_m
    text device_id
    date local_date
    checkin_status status
  }
  points_ledger {
    bigint id PK
    int amount
    ledger_reason reason
    text idempotency_key UK
    int balance_after
  }
  mbti_results {
    uuid user_id PK
    char mbti_type
    text source
  }
  agent_proposals {
    bigint id PK
    permission_level level
    proposal_status status
    jsonb payload
  }
```

---

## 8. API (apps/api)

| 경로 | 하는 일 | DB | 명세 |
| --- | --- | --- | --- |
| `POST /api/auth/callback` | 프로필 생성 · 가입 +500P | `profiles` · `award_points` | [01](specs/01-auth.md) |
| `PUT /api/mbti` | MBTI 결과 저장 · +300P(1회) | `mbti_results` · `complete_survey` | [03](specs/03-survey-mbti.md) |
| `PUT /api/survey/:code` | 생활 설문·상태 체크 답 저장 · 완료 | `survey_responses` · `user_preferences` | [03](specs/03-survey-mbti.md) |
| `GET /api/recommend` | 오늘의 할 일 (없으면 규칙 기반 즉시) | `recommendations` · `candidate_events` | [04](specs/04-recommend.md) |
| `GET /api/recommend/why?id=` | 추천 근거 (코드가 만든 사실) | `activity_log` · `user_preferences` · `mbti_results` | [04](specs/04-recommend.md) |
| `GET /api/events/:id/preview` | 원문 값 + AI 미리보기 + 근거 + 소감 | `events` · `event_previews` · `feedback` | [05](specs/05-preview.md) |
| `GET /api/travel-cost/:eventId` | 왕복 교통비 · 시간 · 받는 포인트 | `travel_estimates` · `fare_table` | [06](specs/06-travel-cost.md) |
| `POST /api/applications` · `PATCH …/:eventId` | 신청 · 취소 | `applications` | [06](specs/06-travel-cost.md) |
| `POST /api/checkin` | HMAC 검증 → 인증 | `do_checkin` | [07](specs/07-checkin.md) |
| `GET /api/kiosk/qr-token?site=` | 현장 QR 토큰 (기기 인증) | `qr_sites` · `kiosk_devices`(신규) | [07](specs/07-checkin.md) |
| `POST /api/points/holds/:id/appeal` | 보류 확인 요청 | `point_holds` | [07](specs/07-checkin.md) |
| `POST /api/attendance` | 출석 도장 | `stamp_attendance` | [08](specs/08-attendance.md) |
| `POST /api/feedback` | 어땠나요? · 소감 | `submit_feedback` | [09](specs/09-feedback-next-step.md) |
| `GET /api/next-step` | 다음 걸음 | `candidate_events` · 단계 규칙 | [09](specs/09-feedback-next-step.md) |
| `GET /api/coupons/nearby` | 제휴 상점 가까운 순 | `partners` · `coupons` · `checkins` | [10](specs/10-points-coupons.md) |
| `POST /api/redeem` | 쿠폰 교환 | `redeem_coupon` | [10](specs/10-points-coupons.md) |
| `POST /api/coupons/:id/use` | 상점 PIN으로 사용 처리 | `coupon_issues` · `partners.pin_hash`(신규) | [10](specs/10-points-coupons.md) |
| `DELETE /api/account` | 탈퇴 | `profiles.deleted_at` | [01](specs/01-auth.md) |
| `POST /api/admin/proposals/:id` | 승인 · 반려 | `decide_proposal` | [11](specs/11-console-approvals.md) |
| `POST /api/admin/holds/:id` | 보류 적립 · 유지 | `decide_hold` | [11](specs/11-console-approvals.md) |
| `GET /api/admin/reports?month=` | 월간 리포트 (PDF는 콘솔 화면의 ‘인쇄 · PDF로 저장’) | 집계 뷰 | [12](specs/12-reports-audit.md) |
| `POST /api/admin/reports/submit` | ‘승인하고 기관에 제출’ — L2 승인 기록 | `submit_report` | [12](specs/12-reports-audit.md) |
| `GET /api/admin/audit` · `GET /api/admin/audit/export` | 감사 로그 (50행 페이지) · CSV 내보내기 | `audit_log` | [12](specs/12-reports-audit.md) |
| `GET /api/admin/users` | 유저 관리: 기관 운영자 명단(역할·O-XXXX·이메일) + 생활권 청년 익명 명단(U-XXXX, 최근 500명) | `org_members` · `profiles` · `checkins` | [11](specs/11-console-approvals.md) |

**구현하며 추가·바뀐 경로 (2026-12-07)**

| 경로 | 하는 일 | 명세 |
| --- | --- | --- |
| `GET /api/auth/config` · `POST /api/auth/mock/{login,operator}` | 테스트용 mock 로그인 (`AUTH_MOCK=1`, 운영 금지) — 실계정 연결 시 교체 | [01](specs/01-auth.md) |
| `GET /api/me` · `GET /api/me/points` · `GET /api/me/attendance?month=` · `GET /api/events` | MVP 동안 앱 읽기도 api 경유 (Supabase 도입 후 RLS 직접 읽기로) | 02·07·08·10 |
| `GET·PATCH /api/profile` | 관심·오늘의 방식 (Supabase 직접 갱신 대신) | [02](specs/02-home.md) |
| `GET /api/survey/:code` · `GET /api/applications` · `GET /api/diary` | 설문 문항·내 답 · 내 신청 · 다이어리 | 03·06·09 |
| `POST /api/recommend/dismiss` | ‘맞지 않아요’ → `activity_log(dismiss)` | [04](specs/04-recommend.md) |
| `POST /api/checkin/code` · `GET /api/checkin/sites?eventId=` | 현장 6자리 코드 인증 (ADR 0008) · 코드 인증용 스팟 목록 | [07](specs/07-checkin.md) |
| `GET /api/points/holds/:id` | 적립 확인 중 상세 | [07](specs/07-checkin.md) |
| `GET /api/coupons/mine` | 내 쿠폰 | [10](specs/10-points-coupons.md) |
| `GET /api/admin/{overview,holds,proposals,surveys,ladder,events,agents,points}` · `PATCH /api/admin/events/:id/preview` | 콘솔 화면 데이터 (집계·익명) · 미리보기 수정 | 11·12 |
| `GET /api/admin/live` | 콘솔 현황 실시간 (SSE, 기관 단위 변경 알림 · 개인 정보 없음) — Supabase 도입 후 Realtime으로 ([ADR 0009](decisions/0009-console-live-sse-then-realtime.md)) | [11](specs/11-console-approvals.md) |
| `POST /api/voice/transcribe` | 음성 소감 받아쓰기 (multipart `audio`·`consent=1`, 음성 미보관) | [13](specs/13-voice.md) |

요청·응답 규칙은 `packages/core/src/contracts`의 zod 스키마로 앱·콘솔·api가 함께 씁니다. 기능별 계약·클라이언트는 `contracts/<기능>.ts` · `clients/<기능>.ts`.

---

## 9. AI (workers/ai)

**숫자와 판정은 코드가, 설명과 요약은 LLM이.** 원문의 일시·장소·비용과 포인트 금액은 LLM이 바꾸지 못합니다.

| 작업 (`src/jobs`) | 주기 | 모델 | 권한 |
| --- | --- | --- | --- |
| collect (행사 수집) | 1시간 | 소형 | 저장 L1 · 게시 L2 |
| preview (미리보기·부담도) | 새 행사마다 | 상위 | L2 |
| recommend (RAG) | 매일 06:00 | 상위 | L0 |
| report (리포트·캠페인) | 주 1회 · 월 1회 | 상위 | L2 (규칙·예산 L3) |
| weekly-bonus · expiry-notice | 매일 00:10 | — | 시스템 |
| 부정 인증 감시 | 실시간 (DB 함수) | 규칙 | L1 |

```mermaid
flowchart TD
  classDef code fill:#E2F2EF,stroke:#09796D,color:#1B2435
  classDef llm fill:#EAF0FA,stroke:#1F5BD8,color:#1B2435
  classDef data fill:#F4F6FA,stroke:#68717F,color:#1B2435

  T["cron 06:00<br/>ai-worker"]:::code --> U["사용자별 입력 모으기<br/>오늘의 방식 · MBTI 4축 · 생활 설문<br/>최근 4주 활동 · 날씨"]:::data
  U --> F["① 걸러내기 (코드)<br/>candidate_events()<br/>단계 · 거리 · 예산 · 날짜 · 숨긴 행사"]:::code
  F --> V["② 찾기 (pgvector)<br/>취향 임베딩과 가까운 20개<br/>HNSW · cosine"]:::code
  V --> W["가중치 (코드)<br/>α = min(활동 수 / 5, 1)<br/>점수 = 유사도 + (1-α)·성향 + α·습관"]:::code
  W --> L["③ 고르기 (LLM)<br/>후보 20개 중 1~3개 + 이유 한 줄<br/>JSON 구조화 출력"]:::llm
  L --> C{"검증 (코드)<br/>후보 안의 id인가? · 금액 재계산<br/>금지어(고립·진단) 없음?"}:::code
  C -- "통과" --> R["recommendations 저장<br/>rank 1~3"]:::data
  C -- "실패" --> B["규칙 기반 상위 3개로 대체"]:::code --> R
  R --> A["앱 홈 · 오늘의 할 일"]:::data
  A --> FB["④ 배우기<br/>노출·상세·dismiss·어땠나요?"]:::data --> U
```

```mermaid
flowchart TD
  classDef l0 fill:#F4F6FA,stroke:#68717F,color:#1B2435
  classDef l1 fill:#EAF0FA,stroke:#1F5BD8,color:#1B2435
  classDef l2 fill:#FDEBD0,stroke:#B86A0E,color:#1B2435
  classDef l3 fill:#FDECEA,stroke:#B42318,color:#1B2435
  classDef log fill:#E2F2EF,stroke:#09796D,color:#1B2435

  A["에이전트 작업 요청<br/>수집 · 미리보기 · 추천 · 리포트 · 감시"] --> O{"오케스트레이터<br/>agent_permissions 등급 확인"}
  O -- "L0 조회·요약" --> E0["바로 실행<br/>추천 생성 · 소감 요약"]:::l0
  O -- "L1 규칙 실행" --> E1["실행 후 사후 보고<br/>원문 저장 · 적립 보류"]:::l1
  O -- "L2 승인 후 실행" --> P["agent_proposals 승인함<br/>데스크톱 · 모바일"]:::l2
  O -- "L3 제안만" --> H["사람이 직접 실행<br/>포인트 규칙·예산·계약"]:::l3
  P --> D{"운영자 결정<br/>decide_proposal()"}
  D -- "승인" --> E2["실행<br/>행사 게시 · 캠페인 · 리포트 제출"]:::l2
  D -- "반려" --> RJ["반려 · 다음 제안에 반영"]:::l0
  E0 --> LOG["audit_log<br/>고치거나 지울 수 없음"]:::log
  E1 --> LOG
  E2 --> LOG
  RJ --> LOG
  H --> LOG
```

- 프롬프트와 출력 스키마는 `src/prompts`에 버전으로 관리하고, 바꿀 때마다 `src/eval` 골든 셋 30건을 통과해야 합니다.
- LLM 월 비용 상한을 넘으면 상위 모델 호출을 멈추고 규칙 기반으로 대체합니다.

### 9-1. AI 음성 지원 (명세 13 · 결정 0007)

근거: [AI_Voice](https://github.com/DevOps0906/AI_Voice) 음성 AI 과정. 소리는 화면을 대신하지 않고 함께 씁니다.

| 단계 | 하는 일 | 구조 | 지키는 선 |
| --- | --- | --- | --- |
| V0 음성으로 듣기 | 오늘의 할 일 · 미리보기 · 어땠나요?를 읽어 줌 | 브라우저 TTS + `toSpeechText`(화면 값 → 읽는 말) | 서버·녹음 없음, 자동 재생 없음 |
| V1 음성 소감 | 소감을 말로 → 받아쓴 글 확인 후 저장 | 앱 녹음 → api `/voice/transcribe` → STT | 음성 즉시 폐기, 글은 가린 뒤 저장 |
| V2 음성 길잡이 | “오늘 뭐 하지?” 대화로 추천 | Cascade: STT → 상태 머신 + LLM(읽기 도구) → TTS | 말 끝 → 첫 소리 p50 ≤ 1.0초, 위기의 말은 규칙이 받고 상담 연결, 쓰기 도구 금지 |

---

## 10. 설문 · 포인트

### 10-1. MBTI 성향 테스트 (명세 03)

선택 설문 · 12문항(축마다 3) · 2지선다 · 축마다 2개 이상 고른 쪽 · 직접 입력 가능 · +300P 1회. 앱 화면에 “공식 MBTI® 검사가 아니라 여가 활동을 고르기 위해 만든 12문항”을 고정 표시합니다.

| # | 축 | 질문 | A | B |
| --- | --- | --- | --- | --- |
| 1 | E / I | 주말 오후가 갑자기 비면 나는 | 사람을 만나서 기운을 얻는다 (E) | 혼자 쉬면서 기운을 채운다 (I) |
| 2 | S / N | 공방 클래스를 고른다면 나는 | 손으로 직접 만들어 보는 체험 (S) | 작품에 담긴 이야기를 듣는 해설 (N) |
| 3 | T / F | 행사 정보를 볼 때 먼저 보는 것은 | 시간·비용·거리 (T) | 분위기와 다녀온 사람의 소감 (F) |
| 4 | J / P | 가고 싶은 행사를 찾으면 나는 | 미리 신청해 둔다 (J) | 그날 기분을 보고 정한다 (P) |
| 5 | E / I | 처음 가는 전시에서 나는 | 혼자 천천히 둘러보는 게 편하다 (I) | 누군가와 이야기하며 보는 게 좋다 (E) |
| 6 | S / N | 처음 걷는 동네에서 눈이 가는 것은 | 가게와 간판처럼 눈앞에 있는 것 (S) | 이 동네의 옛 모습을 상상하는 것 (N) |
| 7 | T / F | 같이 본 공연이 별로였다면 나는 | 어디가 아쉬웠는지 이야기한다 (T) | 함께 보낸 시간이 좋았다고 말한다 (F) |
| 8 | J / P | 산책을 나가면 나는 | 정해 둔 코스를 따라 걷는다 (J) | 발길 닿는 대로 걷는다 (P) |
| 9 | E / I | 작은 모임에서 처음 본 사람과 나는 | 내가 먼저 말을 건다 (E) | 누가 말을 걸어 주면 편하다 (I) |
| 10 | S / N | 서점에서 손이 먼저 가는 책은 | 실용서·여행기처럼 바로 쓸 수 있는 책 (S) | 소설·에세이처럼 이야기가 있는 책 (N) |
| 11 | T / F | 활동을 마치고 남기고 싶은 것은 | 몇 번 다녀왔는지 같은 기록 (T) | 그때 어떤 기분이었는지 한 줄 (F) |
| 12 | J / P | 이번 달 문화생활 계획은 | 달력에 미리 적어 둔다 (J) | 생기면 그때 간다 (P) |

추천 반영: E/I 모임↔혼자 관람 비중 · S/N 체험↔해설·북토크 · T/F 시간·비용 먼저↔분위기·소감 먼저 · J/P 미리 신청↔오늘 바로. 활동이 5번 쌓이면 실제 행동 가중치가 더 커집니다(α = min(활동 수 ÷ 5, 1)).

### 10-2. 포인트 규칙 (명세 10)

| 항목 | 포인트 | 조건 |
| --- | --- | --- |
| 가입 · MBTI · 생활 설문 | +500 · +300 · +300 | 각 1회 |
| 0단계 · 1단계 · 2단계 · 3단계 참여 | +100 · +300~500 · +1,000 · +1,500~3,000 | QR 인증 (2단계부터 교통비 보전) |
| 첫 참여 보너스 | +500 | 장소당 1회 |
| 출석 · 주 3회 출석 | +50 · +500 | 하루 1회 · 다음 날 지급 |
| 어땠나요? · 월 1회 상태 체크 | +50 · +100 | 활동당 · 월 1회 |
| 하루 상한 | 3,000P | 조정·보류 해제 제외 |

1P = 1원 상당 · 적립분 1년 뒤 소멸(30일 전 알림) · 규칙 변경은 L3.

---

## 11. 보안 · 개인정보

- 받는 정보: 닉네임 · 연령대 · 동네. 이름·연락처 없음.
- 개인 테이블 전부 RLS(본인만). 운영자는 집계 뷰만, 5명 미만 숨김.
- QR: 스팟별 비밀값 → 60초 HMAC 토큰, 서버 ±1분, 위치 50m. 비밀값은 api에만, 키오스크는 기기 토큰으로 토큰만 받음.
- 포인트·인증 함수는 service_role만. 앱·콘솔 빌드에 service_role 키가 들어가면 CI에서 실패(비밀값 검사).
- 감사 로그: 사람·AI·시스템 모든 실행, 수정·삭제 불가, 1년 보관.
- 비밀값은 환경별 `.env`와 GitHub Secrets에만. 레포에는 `.env.example`만.
- 음성: 원본은 처리 후 즉시 폐기(저장 0일), 받아쓴 글은 가린 뒤 저장, 녹음 전 고지·동의, 음성 인젝션은 입력 가드레일 + 도구 허가로 막음 (명세 13).

---

## 12. 개발 프로세스

| 항목 | 방식 |
| --- | --- |
| 브랜치 | `main` + 짧은 기능 브랜치 · PR · CI 통과 필수 · 스쿼시 병합 |
| 환경 | local(docker compose) → staging(VM 1대, `main` 자동 배포) → prod(태그 배포, 사람 승인 1회) |
| CI | `turbo run lint typecheck test build --affected` · DB 마이그레이션 적용 + SQL 테스트 · 비밀값 검사 |
| 릴리스 | 청년 앱: 태그 → 서명 빌드 → TestFlight/Play 내부 → 스토어 · 콘솔: 웹 즉시, Tauri는 서명 + 자동 업데이트 · api/worker: 이미지 태그 |
| 리뷰 | CODEOWNERS: `packages/db` 백엔드 필수 · `packages/ui` 디자인 담당 · 화면 PR은 시안 아트보드 링크 + 스크린샷 |
| 의존성 | Renovate 주 1회 · 보안 패치 즉시 (Next.js 12월 15일 패치 포함) |
| 일정 관리 | GitHub Projects · 이슈 = 명세의 수용 기준 단위 · 2주 스프린트 · 스프린트마다 기관 시연 |

### 12-1. 테스트

| 층 | 도구 | 무엇을 |
| --- | --- | --- |
| DB | Postgres 컨테이너 + SQL (→ pgTAP) | 원장·인증·RLS·집계 뷰 |
| 로직 | Vitest | 단계 규칙 · 요금 계산 · 추천 검증기 · MBTI 계산 |
| 웹 E2E | Playwright | 가입 → 인증 → 쿠폰 · 콘솔 승인 · 시안 대조 스크린샷 |
| 앱 E2E | Maestro | 실제 기기 카메라·위치 권한 |
| AI | 골든 셋 30건 | 후보 밖 id · 금지어 · 스키마 위반 → 대체 |
| 부하 | k6 | 06:00 추천 300명 · 동시 인증 50건 |

### 12-2. 완료 기준 (모든 PR)

1. 명세의 수용 기준을 테스트로 통과
2. 화면은 시안 아트보드와 같음 (링크 + 스크린샷)
3. 터치 44px · 대비 4.5:1 · 키보드 포커스
4. 포인트·인증은 DB 함수 경유 · 감사 로그 대상 확인
5. 명세·기획서 갱신

---

## 13. AI 코딩 에이전트와 일하는 방식

루트 `CLAUDE.md`에 넣을 내용 (초안):

```markdown
# YOUP 작업 규칙
- 구조: apps/(youth|console|api) · workers/ai · packages/(db|core|ui|supabase|config)
- 일 단위: docs/specs/NN-*.md 한 개 = PR 한 개. 시작 전에 명세의 수용 기준을 읽는다.
- UI: docs/design/UI_디자인_명세.md와 시안 아트보드가 기준. 새 색·크기를 만들지 않는다.
- 금지: 앱·콘솔에서 service_role 사용, 포인트 금액을 앱 코드에서 계산, 원문 값 수정,
        '고립'·진단 표현, Server Actions(화면 앱), 동적 경로 [id] (쿼리 경로 사용)
- DB 변경: packages/db/supabase/migrations 새 파일 → 타입 재생성 → SQL 테스트 추가
- 명령: pnpm dev --filter=@youp/youth · pnpm test · pnpm db:reset · pnpm e2e
- 완료: 테스트 통과 + 시안 스크린샷 + 명세 체크리스트
```

| 역할 | 맡기는 일 |
| --- | --- |
| 상위 모델 | 설계, DB 마이그레이션, 권한·보안 리뷰, 프롬프트 설계 |
| 중간 모델 | 명세 단위 화면·API 구현, 테스트 작성 |
| 가벼운 모델 | 문구 교체, 반복 수정, 린트 정리 |
| 사람 | 우선순위, PR 리뷰·병합, 기관·상점 소통, 스토어 제출 |

에이전트가 만든 PR도 CI · DB 리뷰 · E2E 1개 추가를 똑같이 요구합니다.

---

## 14. 일정

```mermaid
flowchart TD
  classDef ms fill:#EAF0FA,stroke:#1F5BD8,color:#1B2435
  classDef gate fill:#FDEBD0,stroke:#8A4B00,color:#1B2435
  classDef par fill:#E2F2EF,stroke:#09796D,color:#1B2435
  classDef done fill:#F4F6FA,stroke:#68717F,color:#1B2435
  P0["사전: 기관 1곳 협약 또는 의향서<br/>결정 사항 9개 정리 (17장)"]:::done
  M0["M0 · 1~2주 기반<br/>모노레포 · CI · docker compose<br/>0001_init 마이그레이션 · 소셜 로그인 · packages/ui 토큰"]:::ms
  M1["M1 · 3~4주 핵심 흐름 (AI 없음)<br/>첫 화면 → 규칙 추천 → 수동 미리보기<br/>→ QR → 출석 → 원장 → 콘솔 현황 실시간"]:::ms
  G1{"휴대폰 인증 →<br/>콘솔 숫자 5초 안 반영?"}:::gate
  M2["M2 · 5~6주 AI 1차<br/>수집 · 미리보기 초안 · 승인함 · 감사 로그 · RAG 추천"]:::ms
  N1["6주 · 네이티브 내부 테스트<br/>TestFlight · Play 내부 트랙"]:::par
  M3["M3 · 7~8주 나머지 기능<br/>MBTI·생활 설문 · 이동 비용·신청 · 피드백·다음 걸음<br/>쿠폰·제휴 · 리포트 · 모바일 승인함"]:::ms
  M4["M4 · 9~10주 데이터·현장<br/>미리보기 60곳 · 제휴 15곳 QR<br/>Tauri 키오스크 · 스토어 정식 제출"]:::ms
  M5["M5 · 11~12주 점검<br/>E2E 전체 · 권한 침투 · 부하 · 운영 매뉴얼"]:::ms
  G2{"구축 완료 점검<br/>E2E 통과 · 보안 지적 0건 · 스토어 승인?"}:::gate
  F["보완 (최대 2주)"]:::done
  PL["13~24주 파일럿<br/>청년 300명 · 월간 리포트 3회"]:::par
  P0 --> M0 --> M1 --> G1
  G1 -- "아니오" --> M1
  G1 -- "예" --> M2 --> M3 --> M4 --> M5 --> G2
  M2 -.-> N1 -.-> M4
  G2 -- "아니오" --> F --> G2
  G2 -- "예" --> PL
```

| 주 | 마일스톤 | 명세 | 끝났다는 기준 |
| --- | --- | --- | --- |
| 1~2 | M0 기반 | 01 · 11(골격) | PR마다 CI 통과, 카카오 로그인, 콘솔 웹 골격 |
| 3~4 | M1 핵심 흐름 (AI 없음) | 02 · 04(규칙) · 05(수동) · 07 · 08 | 휴대폰 인증 → 콘솔 숫자 5초 안 |
| 5~6 | M2 AI 1차 · 6주 네이티브 내부 테스트 | 04(RAG) · 05(AI) · 11 | 규칙 vs RAG 전환율 비교 가능 · 팀원 폰에 앱 설치 |
| 7~8 | M3 나머지 기능 | 03 · 06 · 09 · 10 · 12 | 앱 25 · 콘솔 11 화면 실데이터 동작 |
| 9~10 | M4 데이터·현장 · 스토어 제출 | 05 · 07 | 미리보기 60곳 · QR 15곳 · 스토어 승인 |
| 11~12 | M5 점검 | 전체 | E2E 전체 · 보안 지적 0건 · 운영 매뉴얼 |
| 13~24 | 파일럿 | — | 청년 300명 · 월간 리포트 3회 |

담당자는 `[담당자]`로 두었습니다. 시작일이 정해지면 주 차를 날짜로 바꿉니다.

---

## 15. 수익화 · 자동화 · 확장

| 구분 | 내용 |
| --- | --- |
| 돈을 내는 쪽 | 청년 무료 · 지자체·청년센터·문화재단 연간 운영 계약 + 집계 리포트 |
| 보상 재원 | 기관 사업비 · 제휴 상점 첫 방문 할인 분담 · 기업 ESG 후원 |
| 판매 형태 | 같은 레포로 설치형(기관 서버 docker compose)과 SaaS(멀티테넌트 `orgs`) 동시 운영 |
| 자동화 | 수집·미리보기·추천·리포트 ai-worker · 배포·출시 CI · 의존성 Renovate · 타입 자동 생성 |
| 확장 | 3~4단계(봉사·직무 체험) 연결 · 다지역 · 콘솔의 승인함·감사 로그·집계 뷰를 ‘AI 에이전트 운영 콘솔’ 템플릿으로 재사용 |
| 정부지원사업 | 파일럿 측정 ①②③을 근거로 청년·지역 문화 지원사업 신청 |

---

## 16. 결정 필요 · 위험

| 항목 | 현재 | 결정할 것 |
| --- | --- | --- |
| 서버 비용 | 예산 문서는 Supabase Pro·Vercel Pro 기준 | Docker 직접 운영 VM 기준으로 다시 계산 |
| 일정 | 구축 3개월 + 파일럿 3개월 vs 로드맵 Local Pilot 2027.1~3 | 시작일 확정 |
| 교통비 보전 | 시안 ‘+1,500P · 교통비 절반’ | 참여 1,000 + 보전 500인지, 왕복 절반 1,500을 따로인지 |
| 테스트 이름 | ‘MBTI 성향 테스트’ (상표) | 정식 출시 전 ‘여가 성향 테스트’로 바꿀지 |
| 소셜 로그인 | 4개 제공사 | 1주 차 카카오 → 나머지 순차 |
| 쿠폰 사용 처리 | 상점 PIN 방식 제안 | 상점 협약서에 PIN 관리 책임 넣기 |
| 콘솔 설치 | 웹 먼저 | Windows 코드 서명 인증서 예산 |
| 실내 위치 정확도 | 50m | 실패 시 현장 6자리 코드 입력 |
| AI 비용 | 월 상한 설정 | 상한 금액 확정 |

| 위험 | 대응 |
| --- | --- |
| iOS 심사 지연·거절 | 6주 차 TestFlight, 9주 차 제출, 위치·카메라 권한 문구 미리 준비 |
| 공지 원문 형식이 제각각 | 수집 실패는 운영자 수동 입력 화면으로, 수정률 지표로 추적 |
| 기관 개인정보 우려 | 집계만·5명 미만 숨김·감사 로그를 협약 첫 장에 |
| 의존성 보안 패치 | Renovate + 보안 패치 당일 반영 규칙 |
