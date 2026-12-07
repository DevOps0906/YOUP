# YOUP

문화예술로 나서고, 동네에서 이어지는 첫걸음 — 청년 앱 · 기관 콘솔 · AI 에이전트.

MVP 핵심 흐름(청년 앱 · 기관 콘솔 · API)이 들어 있습니다. 외부 DB·실계정 없이 mock 데이터로 바로 시연할 수 있습니다.

## 바로 시연하기 (외부 DB 없음)

저장소 루트에서 아래 순서대로 실행합니다. 2~4는 터미널을 하나씩 따로 엽니다. 실제 DB(로컬 Supabase)로 볼 때는 **Docker Desktop을 먼저 실행**해 두세요(아래 ‘로그인 경로’의 안내 참고).

| 순서 | 명령 | 포트 | 하는 일 |
| --- | --- | --- | --- |
| 1 | `pnpm install` | — | 의존성 설치 (처음 한 번) |
| 2 | `pnpm --filter @youp/api dev` | 8000 | API 서버. `DB_MODE=memory`면 PGlite 메모리 DB에 마이그레이션·시드·시연 데이터를 넣고 시작 |
| 3 | `pnpm --filter @youp/youth dev` | 3000 | 청년 앱 |
| 4 | `pnpm --filter @youp/console dev` | 3001 | 기관 콘솔 · 현장 QR 화면 |
| 5 | `node apps/api/demo/smoke.mjs` | — | (선택) API 흐름 자동 점검. 시연 데이터가 조금 바뀐다 |

- `apps/api/.env.local`이 있으면 그 설정이 우선합니다. 실제 DB(로컬 Supabase)에 연결돼 있으면 메모리 DB 대신 그 DB를 씁니다.

## 로그인 경로

> **⚠️ 링크를 열기 전에 확인하세요**
> 1. **Docker Desktop이 설치돼 있고 실행 중이어야 합니다.** 로컬 Supabase(DB)가 Docker 컨테이너로 돌기 때문에, Docker가 꺼져 있으면 api가 DB에 연결하지 못하고 화면에 데이터가 나오지 않습니다. 작업 표시줄의 Docker 고래 아이콘이 ‘Engine running’인지 보고, 터미널에서 `docker ps`에 `youp-supabase-db-1`이 보이면 준비된 것입니다. PC를 재부팅했다면 Docker Desktop을 먼저 켜세요(엔진이 뜨는 데 몇 분 걸릴 수 있음). 컨테이너가 없으면 [`infra/README.md`](infra/README.md)의 ‘로컬 개발’ 절 2번으로 띄웁니다.
> 2. **개발 서버 3개(8000 · 3000 · 3001)가 켜져 있어야 합니다** — 위 ‘바로 시연하기’ 2~4번.
>
> Docker 없이 보려면 `apps/api/.env.local`을 치우고 api를 다시 켜면 메모리 DB(`DB_MODE=memory`)로 돕니다. 이때는 api를 다시 켤 때마다 데이터가 처음 상태로 돌아갑니다.

로그인은 모두 테스트용 mock입니다(실계정 연결 전). 비밀번호는 없습니다.

| 화면 | 주소 | 로그인 방법 |
| --- | --- | --- |
| 청년 앱 | http://localhost:3000/signup | 아무 제공사(카카오·네이버·구글·애플) → 테스트 계정 이름 입력. 처음이면 가입 + 가입 포인트 |
| 기관 콘솔 | http://localhost:3001/login | 역할 선택: 관리자(admin) · 담당자(manager) · 보기 전용(viewer) |
| 현장 QR 화면 | http://localhost:3001/kiosk/qr/?site=00000000-0000-0000-0000-0000000000e1 | 로그인 없음 — 처음 열 때 기기 키 `demo-kiosk` 입력 |
| 모바일 승인함 | http://localhost:3001/m/approvals | 기관 콘솔과 같은 로그인 |

- api를 다시 켜면 메모리 DB가 처음 상태로 돌아갑니다. 예전 로그인은 자동으로 풀리고 로그인 화면으로 이동합니다.
- QR 인증: 현장 QR 화면 아래의 QR 내용을 청년 앱 `/checkin`의 ‘QR 내용 직접 입력’에 넣습니다. 위치 확인(50m)은 PC 크롬 개발자 도구 → Sensors에서 위치를 37.5012, 127.0371로 바꿉니다. 위치가 안 되면 현장 화면의 6자리 코드로도 인증할 수 있습니다.
- 메모리 DB·mock 로그인은 `DB_MODE=memory`이고 운영이 아닐 때만 켜집니다. 실제 DB(로컬 self-hosted Supabase) 연결 방법은 [`infra/README.md`](infra/README.md)의 ‘로컬 개발’ 절.

## 화면 형태

화면은 디자인 시안을 기준으로 합니다([UI 디자인 명세](docs/design/UI_디자인_명세.md)). 아래는 시연 데이터로 찍은 실제 화면입니다.

### 1. 기본 앱형 — 청년 앱 (모바일, 청록 `#09796D`)

아래 탭 5개(홈 · 탐색 · 인증 · 기록 · 내 정보). 한 화면에 할 일 하나, 큰 글씨와 44px 이상 터치 영역.

| 가입 | 첫 화면 | 오늘의 할 일 | 내 정보 · 출석 캘린더 |
| --- | --- | --- | --- |
| ![가입](docs/images/screens/youth-signup.png) | ![첫 화면](docs/images/screens/youth-home.png) | ![오늘의 할 일](docs/images/screens/youth-today.png) | ![내 정보](docs/images/screens/youth-me.png) |

### 2. 관리자형 — 기관 콘솔 (데스크톱, 파랑 `#1F5BD8` · 남색 사이드바)

현황 · 승인함 · 행사·미션 · 단계·사다리 · 포인트·예산 · 설문 집계 · AI 에이전트 · 음성 · 성과 리포트 · 감사 로그 · 유저 관리. 개인 정보 없이 집계만(5명 미만은 ‘—’).

| 로그인 | 현황 (실시간) |
| --- | --- |
| ![콘솔 로그인](docs/images/screens/console-login.png) | ![현황](docs/images/screens/console-dashboard.png) |

| 승인함 | 성과 리포트 (승인하고 기관에 제출 · PDF) |
| --- | --- |
| ![승인함](docs/images/screens/console-approvals.png) | ![성과 리포트](docs/images/screens/console-reports.png) |

| 유저 관리 (역할별 명단 · 청년은 익명 ID만) |
| --- |
| ![유저 관리](docs/images/screens/console-users.png) |

### 3. QR형 — 현장 QR 화면 + 청년 앱 QR 인증

행사장 입구 화면에 1분마다 바뀌는 QR과 6자리 현장 코드를 띄우고, 청년 앱에서 QR(또는 코드) + 위치로 참여를 인증합니다.

| 현장 QR 화면 (키오스크) | 청년 앱 QR 인증 |
| --- | --- |
| ![현장 QR](docs/images/screens/kiosk-qr.png) | ![QR 인증](docs/images/screens/youth-checkin.png) |

## 개발 단계

일정 정본은 [개발 기획서 14장](docs/YOUP_개발기획서.md#14-일정)입니다. 현재 상태(2026-12-07 기준)는 아래와 같고, 매 작업 끝의 상태는 [`tasks/NOW.md`](tasks/NOW.md)에 있습니다.

| 단계 | 주 | 만드는 것 | 상태 |
| --- | --- | --- | --- |
| P0 사전 | — | 기관 협약·의향서, 결정 사항 정리 | 진행 — 기관 확정 필요 항목 남음(ADR 0008 임시 규칙 4건 등) |
| M0 기반 | 1~2 | 모노레포 · CI · Docker · DB 마이그레이션 · 로그인 · UI 토큰 | ✅ 완료 — 로그인은 mock(실제 카카오 등은 task-009 대기) |
| M1 핵심 흐름 | 3~4 | 첫 화면 → 규칙 추천 → 미리보기 → QR → 출석 → 원장 → 콘솔 현황 실시간 | ✅ 완료 (메모리 DB 기준) |
| G1 관문 | — | 휴대폰 인증 → 콘솔 숫자 5초 안 반영 | 메모리 DB·로컬 Supabase Postgres에서 확인 · 실제 휴대폰으로는 미확인 |
| M2 AI 1차 | 5~6 | 수집 · 미리보기 초안 · 승인함 · 감사 로그 · RAG 추천 | ✅ 완료 — 키 없을 때 mock LLM |
| 네이티브 내부 테스트 | 6 | Capacitor 앱 · TestFlight · Play 내부 트랙 | ⬜ 미착수 (지금은 웹으로만 실행) |
| M3 나머지 기능 | 7~8 | MBTI·생활 설문 · 이동 비용·신청 · 피드백·다음 걸음 · 쿠폰 · 리포트 · 모바일 승인함 | ✅ 완료 (mock 데이터) — 행사 전날 알림만 남음 |
| M4 데이터·현장 | 9~10 | 미리보기 60곳 · 제휴 15곳 QR · Tauri 키오스크 · 스토어 제출 | ⬜ 미착수 |
| M5 점검 | 11~12 | E2E 전체 · 권한 침투 · 부하 · 운영 매뉴얼 | 일부 — 웹 E2E 16건 · DB/SQL 테스트 · CI 통과 |
| G2 관문 → 파일럿 | 13~24 | 청년 300명 · 월간 리포트 3회 | ⬜ 미착수 |

**다음 할 일**: 실제 소셜 로그인(task-009, 로컬 Supabase 연결은 완료 — [`infra/README.md`](infra/README.md#로컬-개발-pnpm-dev--로컬-supabase-2026-12-07-확인)) → 네이티브 앱 빌드 → 현장 데이터 입력. 작업 목록은 [`tasks/README.md`](tasks/README.md).

## 먼저 읽기

| 문서 | 위치 |
| --- | --- |
| 개발 기획서 | `docs/YOUP_개발기획서.md` |
| UI 디자인 명세 (시안 기준) | `docs/design/UI_디자인_명세.md` |
| 기능 명세 | `docs/specs/` |
| 결정 기록 | `docs/decisions/` |
| DB | `packages/db/` |
| 시안 | 청년 앱 https://claude.ai/artifact/PgB6FNTymF51QxACWKJBdB · 기관 콘솔 https://claude.ai/artifact/82yyUMYhPciBp3Stzxunvt |
