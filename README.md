# YOUP

문화예술로 나서고, 동네에서 이어지는 첫걸음 — 청년 앱 · 기관 콘솔 · AI 에이전트.

MVP 핵심 흐름(청년 앱 · 기관 콘솔 · API)이 들어 있습니다. 외부 DB·실계정 없이 mock 데이터로 바로 시연할 수 있습니다.

## Docker로 실행하기 — 어떤 컨테이너를 띄우나

실제 DB로 프로그램을 개발·테스트할 때는 **Docker로 로컬 Supabase 4개 컨테이너만** 띄우고, 앱·콘솔·API는 `pnpm dev`로 PC에서 직접 실행합니다. (Docker가 없으면 → [Docker 없이 테스트하기](#docker-없이-테스트하기))

| 컨테이너 | 이미지 | 하는 일 | 포트 (이 PC에서만) |
| --- | --- | --- | --- |
| `youp-supabase-db-1` | `supabase/postgres:17` | DB (Postgres 17 + pgvector) — 모든 데이터 | `127.0.0.1:54322` |
| `youp-supabase-auth-1` | `supabase/gotrue` | 로그인 (실제 소셜 로그인용, task-009) | 내부 |
| `youp-supabase-rest-1` | `postgrest/postgrest` | 앱이 DB를 읽는 REST API (RLS 적용) | 내부 |
| `youp-supabase-realtime-1` | `supabase/realtime` | 실시간 변경 알림 | 내부 |
| `migrate` (일회성, 실행 후 자동 삭제) | `supabase/postgres:17` | 마이그레이션 0001~ 적용 후 종료 | — |

- 띄우지 않는 것: `caddy`(입구) · `api` · `ai-worker` · `dashboard-web` 이미지는 운영 배포용입니다. 로컬에서는 `pnpm dev`로 대신합니다.
- 명령은 저장소의 `infra/` 폴더에서 실행합니다. macOS·Linux 터미널, Windows **Git Bash** 기준입니다.

**처음 한 번 — 키 만들기 · 띄우기 · DB 채우기**

```bash
cd infra
sh scripts/generate-keys.sh                       # 1) env/.env 생성 (비밀값, 화면에 출력 안 함, git에 안 올라감)

export HTTP_PORT=54321                            # 2) api(8000)와 겹치지 않게 입구 포트 변경
DC="docker compose --env-file env/.env -f docker-compose.yml -f docker-compose.dev.yml -p youp-supabase"

$DC up -d --wait db auth rest realtime            # 3) Supabase 4개 띄우기 (처음엔 이미지 받느라 몇 분)
MSYS_NO_PATHCONV=1 $DC --profile tools run --rm migrate   # 4) 마이그레이션 적용 (macOS·Linux는 MSYS_NO_PATHCONV=1 없어도 됨)

cd ..                                             # 5) 시드 + 시연 데이터 (저장소 루트에서)
for f in packages/db/supabase/seed.sql apps/api/demo/seed-demo.sql apps/api/demo/seed-demo-*.sql; do
  docker exec -i youp-supabase-db-1 psql -q -U postgres -d postgres -v ON_ERROR_STOP=1 --single-transaction < "$f"
done
```

그다음 `apps/api/.env.local`을 만들어 api를 이 DB에 연결합니다(값은 `infra/env/.env`에서 — 자세한 항목은 [`infra/README.md`](infra/README.md) ‘로컬 개발’ 5번). 그리고 `pnpm --filter @youp/api dev` · `pnpm --filter @youp/youth dev` · `pnpm --filter @youp/console dev`.

**매일 쓰는 명령** (`infra/` 폴더에서, 위의 `HTTP_PORT`·`DC` 두 줄을 먼저 실행)

| 하고 싶은 것 | 명령 |
| --- | --- |
| 켜기 (PC 재부팅 후 등, 데이터 그대로) | `$DC up -d --wait db auth rest realtime` |
| 상태 확인 | `docker ps --filter name=youp-supabase` → 4개가 `healthy`면 정상 |
| 끄기 (데이터 보존) | `$DC stop` |
| 로그 보기 | `docker logs youp-supabase-db-1 --tail 50` (auth·rest·realtime도 같은 방식) |
| DB에 직접 접속 | `docker exec -it youp-supabase-db-1 psql -U postgres -d postgres` |
| 새 마이그레이션 적용 | `MSYS_NO_PATHCONV=1 $DC --profile tools run --rm migrate` (이미 적용한 파일은 건너뜀) |
| 완전히 처음부터 (데이터 삭제) | `$DC down -v` → 위 ‘처음 한 번’의 3)부터 다시 |

**테스트용 일회성 DB** — 빈 Postgres에 마이그레이션 전체 + SQL 테스트를 돌리고 컨테이너를 지웁니다(개발용 DB와 별개, 프로젝트 `youp-dbtest`).

| OS | 명령 (저장소 루트) |
| --- | --- |
| macOS · Linux | `bash infra/docker/scripts/db-test.sh` |
| Windows Git Bash | `MSYS_NO_PATHCONV=1 bash infra/docker/scripts/db-test.sh` |
| Windows PowerShell | `infra/docker/scripts/db-test.ps1` |

> Windows **PowerShell**에서 위 명령을 쓸 때는 `export HTTP_PORT=54321` 대신 `$env:HTTP_PORT=54321`, `$DC` 대신 `docker compose --env-file env/.env -f docker-compose.yml -f docker-compose.dev.yml -p youp-supabase`를 그대로 적습니다. `MSYS_NO_PATHCONV=1`은 필요 없습니다.

## 설치 · 설정 (macOS · Windows · Linux)

처음 한 번만 합니다. **필수**는 Git · Node.js 24 이상(LTS 권장) · pnpm 12 · Chrome이고, **Docker는 실제 DB(로컬 Supabase)로 볼 때만** 필요합니다. Docker 없이도 [메모리 DB로 테스트](#docker-없이-테스트하기)할 수 있습니다.

### 1. 필수 도구

| 도구 | macOS (맥북) | Windows (데스크톱) | Linux (Ubuntu·Debian 기준) |
| --- | --- | --- | --- |
| 패키지 관리자 | [Homebrew](https://brew.sh): `/bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)"` | `winget` (Windows 10·11 기본 포함) | `apt` |
| Git | `brew install git` (또는 `xcode-select --install`) | `winget install Git.Git` → **Git Bash** 함께 설치됨 | `sudo apt install -y git` |
| Node.js 24 이상 (LTS 권장) | `brew install node` | `winget install OpenJS.NodeJS.LTS` | `curl -fsSL https://deb.nodesource.com/setup_lts.x \| sudo -E bash -` → `sudo apt install -y nodejs` |
| pnpm 12 | `corepack enable` | `corepack enable` (관리자 PowerShell) | `sudo corepack enable` |
| Chrome (E2E용) | `brew install --cask google-chrome` | `winget install Google.Chrome` | [chrome.com](https://www.google.com/chrome/)에서 `.deb` 받아 `sudo apt install ./google-chrome-stable_current_amd64.deb` |

- 버전 확인: `git --version` · `node -v`(v24 이상) · `pnpm -v`(저장소 폴더에서 실행하면 corepack이 12.26을 받아 옴).
- nvm·fnm 같은 Node 버전 관리자를 써도 됩니다(`nvm install --lts`).
- Windows: 이 문서의 셸 명령은 **Git Bash** 기준입니다. PowerShell도 `pnpm` 명령은 똑같이 됩니다.

### 2. 저장소 받기 · 의존성 설치 (세 OS 같음)

```bash
git clone https://github.com/DevOps0906/YOUP.git
cd YOUP
pnpm install
```

### 3. Docker (선택 — 실제 DB로 볼 때만)

| | macOS | Windows | Linux |
| --- | --- | --- | --- |
| 설치 | [Docker Desktop for Mac](https://docs.docker.com/desktop/setup/install/mac-install/) — Apple 칩(M1~)·Intel 칩 중 내 Mac에 맞는 것. 또는 `brew install --cask docker` | [Docker Desktop for Windows](https://docs.docker.com/desktop/setup/install/windows-install/) — 설치 중 **WSL 2** 사용 선택. 또는 `winget install Docker.DockerDesktop` | Docker Engine: `curl -fsSL https://get.docker.com \| sudo sh` |
| 설치 후 | Docker Desktop 앱 실행 | 재부팅 → Docker Desktop 실행. WSL이 없다고 나오면 관리자 PowerShell에서 `wsl --install` 후 재부팅 | `sudo usermod -aG docker $USER` → 로그아웃 후 다시 로그인(sudo 없이 docker 쓰기). `sudo systemctl enable --now docker` |
| 실행 확인 | `docker ps` 가 오류 없이 표 출력 | `docker ps` (Git Bash·PowerShell) | `docker ps` |
| 자원 | Docker Desktop → Settings → Resources에서 메모리 4GB 이상 | 같음 | 제한 없음 |

- PC를 켤 때마다 Docker Desktop(macOS·Windows)을 먼저 실행해야 합니다. 엔진이 뜨는 데 몇 분 걸릴 수 있습니다. Linux는 `systemctl enable`로 자동 시작됩니다.
- Docker가 준비되면 [`infra/README.md`](infra/README.md)의 ‘로컬 개발’ 절대로 Supabase를 띄우고 `apps/api/.env.local`을 만듭니다.

### 4. OS별로 다른 점

| 항목 | macOS · Linux | Windows (Git Bash) |
| --- | --- | --- |
| DB 테스트·마이그레이션 스크립트 | `bash infra/docker/scripts/db-test.sh` | `MSYS_NO_PATHCONV=1 bash infra/docker/scripts/db-test.sh` (Git Bash가 컨테이너 경로를 Windows 경로로 바꾸지 않게) 또는 PowerShell에서 `infra/docker/scripts/db-test.ps1` |
| 포트 8000·3000·3001·54321·54322가 이미 쓰이는지 | `lsof -i :8000` | PowerShell: `Get-NetTCPConnection -LocalPort 8000` |
| 줄바꿈 | 그대로 | `git config --global core.autocrlf true` 권장 |
| 파일 감시 느림 경고(Next.js) | — | 저장소를 네트워크 드라이브가 아닌 로컬 디스크에 두면 사라짐. 무시해도 동작함 |

## 바로 시연하기 (외부 DB 없음)

| 순서 | 명령 | 포트 | 하는 일 |
| --- | --- | --- | --- |
| 1 | `pnpm --filter @youp/youth dev` | 3000 | 청년 앱 |
| 2 | `pnpm --filter @youp/console dev` | 3001 | 기관 콘솔 · 현장 QR 화면 |

👉 **서버가 실행된 상태여야 바로 아래 [로그인 경로](#로그인-경로)의 링크가 활성화됩니다.** 서버가 꺼져 있으면 링크를 눌러도 페이지가 열리지 않습니다.

## 로그인 경로

> [!CAUTION]
> **반드시 서버가 돌아가는 상태여야 앱이 활성화됩니다.**
> 청년 앱(3000) · 기관 콘솔(3001)과 함께 **API 서버(8000)도 켜져 있어야** 화면에 데이터가 나옵니다 — `pnpm --filter @youp/api dev`.
> 실제 DB(로컬 Supabase)로 볼 때는 **Docker Desktop이 설치·실행 중**이고 `docker ps`에 `youp-supabase-db-1`이 보여야 합니다. 컨테이너가 없으면 [`infra/README.md`](infra/README.md)의 ‘로컬 개발’ 절 2번으로 띄웁니다.
> Docker가 없다면 → [Docker 없이 테스트하기](#docker-없이-테스트하기)대로 메모리 DB로 테스트할 수 있습니다.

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

## Docker 없이 테스트하기

Docker가 설치돼 있지 않아도 **메모리 DB 모드**로 앱 전체 흐름을 테스트할 수 있습니다. api가 시작할 때 PC 메모리 안에 DB(PGlite)를 만들고, 실제와 같은 마이그레이션·시드·시연 데이터를 넣습니다. 외부 DB·실계정·API 키는 필요 없습니다.

**준비물**

| 필요 | 확인 명령 | 없을 때 |
| --- | --- | --- |
| Node.js 24 이상 | `node -v` | https://nodejs.org 에서 LTS 설치 |
| pnpm 12 | `pnpm -v` | `corepack enable` (Node에 포함) → 저장소에서 `pnpm -v` 하면 맞는 버전을 받음 |
| Chrome | — | 자동 E2E 테스트(아래 C)에만 필요. 손으로 테스트할 때는 아무 브라우저나 |
| Docker | 필요 없음 | — |

**A. 메모리 DB로 서버 켜기**

| 순서 | 할 일 | 확인 |
| --- | --- | --- |
| 1 | `pnpm install` | 오류 없이 끝남 |
| 2 | `apps/api/.env.local` 파일이 있으면 이름을 `.env.local.bak`으로 바꾼다 (새로 받은 저장소에는 없음) | 이 파일이 있으면 Docker의 DB를 찾다가 실패한다 |
| 3 | 터미널 1: `pnpm --filter @youp/api dev` | 로그에 `DB_MODE=memory: 시연용 메모리 DB 준비` |
| 4 | 터미널 2: `pnpm --filter @youp/youth dev` | http://localhost:3000 열림 |
| 5 | 터미널 3: `pnpm --filter @youp/console dev` | http://localhost:3001 열림 |
| 6 | (선택) 터미널 4: `node apps/api/demo/smoke.mjs` | 모든 줄이 ✅ |

그다음 위 [로그인 경로](#로그인-경로)의 링크로 들어가면 됩니다.

**B. 손으로 해 보는 테스트 순서** (청년 앱과 콘솔을 브라우저 창 두 개로 나란히 열면 편합니다)

| # | 어디서 | 할 일 | 이렇게 되면 정상 |
| --- | --- | --- | --- |
| 1 | 청년 앱 `/signup` | 아무 제공사 → 이름 입력 | 첫 화면(‘오늘은 어떻게 즐기고 싶나요?’) |
| 2 | 청년 앱 첫 화면 | 관심·오늘의 방식 고르고 ‘첫걸음 추천 받기’ | 오늘의 할 일 카드 |
| 3 | 청년 앱 | 카드 → 미리보기 → 이동 비용 → 신청하기 | 신청 완료, 내 정보 캘린더에 점선 |
| 4 | 콘솔 `/login` | 관리자 선택 → 현황 | 오늘 인증 수 등 숫자 |
| 5 | 새 창 `/kiosk/qr/?site=…` | 기기 키 `demo-kiosk` | QR과 6자리 코드 |
| 6 | 청년 앱 `/checkin` | ‘QR 내용 직접 입력’에 QR 아래 내용 붙여 넣기 (위치는 Sensors에서 37.5012, 127.0371) 또는 6자리 코드 | 인증 완료 → 출석 → 포인트 적립 |
| 7 | 콘솔 현황 | 그대로 보고 있기 | 몇 초 안에 오늘 인증 수가 늘어남 |
| 8 | 청년 앱 내 정보 → 포인트 | 쿠폰 교환 → 패스 → PIN `1234` | 포인트 차감, 쿠폰 사용 완료 |
| 9 | 콘솔 | 승인함 승인 · 성과 리포트 ‘승인하고 기관에 제출’ · 유저 관리 | 감사 로그에 기록, 유저 목록에 방금 가입한 청년(U-XXXX) |

**C. 자동 테스트 (Docker 없이 되는 것)**

| 명령 | 무엇을 확인 |
| --- | --- |
| `pnpm typecheck` | 전체 타입 |
| `pnpm test` | 단위 테스트 |
| `pnpm --filter @youp/db test` | 마이그레이션 전체 + SQL 테스트 (PGlite, Docker 불필요) |
| `pnpm --filter @youp/e2e-web e2e` | 브라우저 E2E 전체 (설치된 Chrome 사용). 서버가 꺼져 있으면 메모리 DB로 스스로 띄운다 |

**알아 둘 점**
- api를 다시 켜면 데이터가 처음 상태로 돌아갑니다. 브라우저에 남은 예전 로그인은 자동으로 풀리고 로그인 화면으로 갑니다.
- E2E는 이미 켜져 있는 서버(8000·3000·3001)를 그대로 씁니다. 메모리 DB로 확인하려면 A의 2번처럼 `.env.local`을 치운 상태에서 돌리세요. E2E를 두 개 동시에 돌리면 결과 폴더가 충돌합니다.
- Docker가 있어야만 하는 것: `infra/docker/scripts/db-test.sh`(빈 Postgres에 적용 테스트)와 실제 Supabase 연결. 이 둘은 GitHub CI에서도 돌므로 PR에서 확인됩니다.

## DB 구조와 흐름

### 1. DB가 준비되는 순서

```mermaid
flowchart TD
  classDef choice fill:#FDEBD0,stroke:#8A4B00,color:#1B2435
  classDef db fill:#EAF0FA,stroke:#1F5BD8,color:#1B2435
  classDef mig fill:#E2F2EF,stroke:#09796D,color:#1B2435
  classDef app fill:#F4F6FA,stroke:#68717F,color:#1B2435

  START["pnpm --filter @youp/api dev"]:::app --> Q{"apps/api/.env.local 에<br/>DB_MODE=postgres ?"}:::choice
  Q -- "아니오 · Docker 불필요" --> MEM[("메모리 DB · PGlite<br/>api를 켤 때마다 새로 만듦")]:::db
  Q -- "예 · Docker 필요" --> SB[("로컬 Supabase · Postgres 17<br/>+ Auth · PostgREST · Realtime")]:::db

  MEM --> M1
  SB -- "migrate 컨테이너<br/>(적용한 파일은 건너뜀)" --> M1

  subgraph MIG["마이그레이션 · packages/db/supabase/migrations"]
    M1["0001 기본 구조<br/>기관 · 청년 프로필 · 행사 · QR · 체크인<br/>포인트 원장 · 쿠폰 · 감사 로그 · RLS"]:::mig
    M2["0002 MVP 규칙<br/>6자리 코드 · 키오스크 기기 · 보류 · 오류 코드"]:::mig
    M3["0003 보안 강화<br/>함수 실행 권한 · 쿠폰 멱등 키"]:::mig
    M4["0004 실시간 알림<br/>pg_notify 트리거 · Realtime 발행"]:::mig
    M5["0005 리포트 제출<br/>submit_report · L2 감사 기록"]:::mig
    M6["0006 Supabase 호환<br/>pgcrypto 경로"]:::mig
    M1 --> M2 --> M3 --> M4 --> M5 --> M6
  end

  M6 -- "메모리 DB: 자동<br/>Supabase: infra/README 4번" --> SEED["seed.sql<br/>설문 · 포인트 규칙 · 기본 값"]:::mig
  SEED --> DEMO["apps/api/demo/seed-demo*.sql<br/>시연 기관 · 행사 · 청년 · 쿠폰"]:::mig
  DEMO --> READY["api 준비 완료 → 앱 · 콘솔 사용"]:::app
```

### 2. 데이터가 흐르는 길

```mermaid
flowchart LR
  classDef ui fill:#E2F2EF,stroke:#09796D,color:#1B2435
  classDef con fill:#EAF0FA,stroke:#1F5BD8,color:#1B2435
  classDef srv fill:#F4F6FA,stroke:#68717F,color:#1B2435
  classDef db fill:#FDEBD0,stroke:#8A4B00,color:#1B2435

  YA["청년 앱 :3000<br/>가입 · 추천 · 신청 · QR 인증 · 쿠폰"]:::ui
  KQ["현장 QR 화면<br/>1분마다 바뀌는 QR"]:::con
  API["API :8000<br/>요청 검증 (zod 계약)"]:::srv
  FN["DB 함수<br/>do_checkin · stamp_attendance<br/>award_points · redeem_coupon<br/>decide_* · submit_report"]:::db
  TB[("개인 테이블 · RLS<br/>profiles · checkins<br/>points_ledger · coupon_issues")]:::db
  VW[("집계 뷰 · 5명 미만 숨김<br/>v_org_* · audit_log")]:::db
  NT["알림<br/>pg_notify · Realtime"]:::srv
  CO["기관 콘솔 :3001<br/>현황 · 승인함 · 리포트 · 유저 관리"]:::con

  YA -- "요청" --> API
  KQ -- "QR 토큰 요청" --> API
  API -- "포인트·인증·쿠폰 쓰기는<br/>DB 함수로만" --> FN
  FN --> TB
  TB --> VW
  TB -- "체크인·보류·제안 변경" --> NT
  NT -- "SSE (/api/admin/live)" --> CO
  VW -- "API로 읽기" --> CO
```

- 포인트 금액·한도·인증 판정은 앱 코드가 아니라 **DB 함수 안에서만** 계산합니다.
- 콘솔은 청년 개인 데이터를 직접 보지 않고 **집계 뷰와 익명 ID(U-XXXX)** 만 봅니다.
- 자세한 테이블 구조는 [개발 기획서 7장](docs/YOUP_개발기획서.md)과 `packages/db/supabase/migrations/`에 있습니다.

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
