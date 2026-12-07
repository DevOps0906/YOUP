# YOUP UI 디자인 명세 — 시안 기준

> **원칙: 디자인 시안이 기준입니다.** 색·글자·간격·컴포넌트·화면 구성은 아래 시안의 값을 그대로 씁니다. 바꿔야 하면 시안을 먼저 고치고 구현합니다 ([결정 0006](../decisions/0006-ui-follows-design.md)).

| 시안 | 링크 | 화면 |
| --- | --- | --- |
| 청년 앱 | https://claude.ai/artifact/PgB6FNTymF51QxACWKJBdB | 25개 (390×844) |
| 기관 콘솔 | https://claude.ai/artifact/82yyUMYhPciBp3Stzxunvt | 11개 (페이지 1440 폭 + 모바일 승인함 390 + 현장 QR 768×1024) |

아트보드 링크(`…#artboard-이름`)는 아래 표마다 붙어 있습니다. PR에는 해당 아트보드 링크를 반드시 적습니다.

---

## 1. 디자인 토큰

`packages/ui/src/styles/tokens.css` 한 파일에 같은 이름으로 정의합니다. Tailwind CSS v4 `@theme`로 유틸리티 클래스(`text-ink`, `bg-app-primary`, `rounded-card` …)와 CSS 변수(`--yp-이름`)를 함께 내보내며, 앱·콘솔은 `@import '@youp/ui/styles.css'`로 씁니다. 콘솔은 `<html data-theme="console">`로 `primary`를 파랑으로 바꿉니다. 클래스 이름표는 `packages/ui/README.md`.

### 1-1. 색

| 토큰 | 값 | 쓰는 곳 | 대비 (WCAG) |
| --- | --- | --- | --- |
| ink | #1B2435 | 본문·제목 글자 | 흰 바탕 15.6:1 |
| sub | #4F5868 | 보조 글자·라벨 | 흰 바탕 7.2:1 |
| muted | #68717F | 캡션·비활성 아이콘 | 흰 바탕 4.9:1 · 앱 바탕 4.6:1 |
| line | #D9DEE7 | 테두리·구분선 | 장식용 |
| divider | #EEF0F3 | 목록 안 구분선 | 장식용 |
| bg-app | #F6F7FA | 앱 화면 바탕 |  |
| bg-console | #F4F6FA | 콘솔 화면 바탕 |  |
| surface | #FFFFFF | 카드·시트 |  |
| navy | #13254A | 강조 블록(잔액·결과·배너), 콘솔 사이드바 | 흰 글자 15.1:1 |
| navy-2 | #244380 | 콘솔 사이드바 선택 항목 |  |
| navy-sub | #C9D4EA | 남색 위 보조 글자 | 남색 위 10.1:1 |
| app-primary | #09796D | 앱 주요 버튼·선택·포인트 숫자 | 흰 바탕 5.3:1 · 흰 글자 5.3:1 |
| app-primary-soft | #E2F2EF | 앱 선택 배경·성공 배너·민트 태그 | 주요색 글자 4.6:1 |
| console-primary | #1F5BD8 | 콘솔 주요 버튼·차트 1계열·링크 | 흰 바탕 5.9:1 |
| console-primary-soft | #EAF0FA | 콘솔 L1 태그·AI 제안 배경·선택 행 | 주요색 글자 5.2:1 |
| chart-2 | #A9C3EE | 차트 2계열 (막대·누적) | 장식(값은 글자로 함께 표기) |
| chart-3 | #C4CAD4 | 차트 3계열 | 장식 |
| warn | #8A4B00 | 보너스·소멸 예정·L2 태그 글자 (앱·콘솔 공통) | 연주황 바탕 5.8:1 |
| warn-soft | #FDEBD0 | 보너스·L2 배경 |  |
| danger | #B42318 | L3 태그 글자 | 연빨강 바탕 5.8:1 |
| danger-soft | #FDECEA | L3 배경 |  |
| kakao | #FEE500 / 글자 #191919 | 카카오 버튼 | 제공사 가이드 |
| naver | #03A94D / 글자 #FFFFFF | 네이버 버튼 | 제공사 가이드 |
| apple | #111111 / 글자 #FFFFFF | Apple 버튼 | 제공사 가이드 |

- 앱의 주요색은 청록 `app-primary`, 콘솔의 주요색은 파랑 `console-primary`입니다. 같은 컴포넌트를 앱·콘솔이 함께 쓰므로 `primary`는 앱/콘솔 테마에서 각각 다르게 연결합니다.
- 연한 바탕 위 작은 글자는 4.5:1 이상인 조합만 씁니다. 시안의 주황 글자는 이 기준에 맞춰 `#8A4B00`으로 통일했습니다(시안 반영 완료).
- 차트 2·3계열은 색만으로 구분하지 않고 값과 이름을 글자로 함께 씁니다.

### 1-2. 글자

글꼴: **Pretendard** (대체 `Noto Sans KR`, `sans-serif`). 한국어는 `word-break: keep-all`, 제목 자간 −0.03em.

**청년 앱 (모바일 고정 폭)**

| 이름 | 크기 / 굵기 / 줄간격 / 자간 | 쓰는 곳 |
| --- | --- | --- |
| display | 26px / 800 / 1.35 / -0.035em | 가입 화면 대표 문구 |
| title | 22px / 800 / 1.35~1.4 / -0.03em | 화면 제목 (h1) |
| question | 24px / 800 / 1.45 / -0.03em | MBTI 문항 |
| hero-number | 32~40px / 800 | 적립·잔액·MBTI 유형 |
| card-title | 15~17px / 800 | 카드 제목 |
| body | 15px / 500 / 1.6 | 본문 (모바일 기준) |
| label | 13px / 700 | 섹션 라벨 |
| caption | 12~12.5px / 500 / 1.6 | 보조 설명·각주 |
| tag | 12px / 700 | 태그 |
| tab | 11px / 500 (선택 700) | 하단 탭 글자 |

**기관 콘솔 (반응형)**

| 이름 | 크기 | 쓰는 곳 |
| --- | --- | --- |
| title | 32px → 26px (≤1199) → 22px (≤767) / 800 | 페이지 제목 (`.yt`) |
| kpi | 32px / 800 / -0.03em | KPI 숫자 |
| section | 17px / 800 | 카드 제목 |
| body | 16px → 15px (≤767) | 본문 |
| table | 13.5px / 헤더 12.5px 700 | 표 |
| caption | 12.5px | 출처·각주 |

### 1-3. 반응형 기준 (앱·콘솔 공통)

| 구간 | 폭 | 제목 | 본문 | 레이아웃 |
| --- | --- | --- | --- | --- |
| 모바일 | ~767px | 22px | 15px | 1열 · 앱 하단 탭 · 콘솔 사이드바는 위로 쌓임 · 표는 가로 스크롤 |
| 태블릿 | 768~1199px | 26px | 16px | 카드 2열 · 콘솔 사이드바 유지 |
| 데스크톱 | 1200px~ | 32px | 16px | 사이드바 + 본문 · 카드 3~4열 (`auto-fit, minmax(220~460px, 1fr)`) |

청년 앱은 모바일 기준 디자인(390 폭)을 태블릿에서는 가운데 최대 480px로 보여 줍니다.

### 1-4. 둥글기 · 간격

| 이름 | 값 | 쓰는 곳 |
| --- | --- | --- |
| pill | 20px | 칩 |
| card | 16px | 카드·섹션 (앱·콘솔) |
| hero | 18~20px | 잔액·결과 블록, QR 틀 |
| button-app | 12px | 앱 버튼·입력 |
| button-console | 10px | 콘솔 버튼·세그먼트 |
| tag | 10px | 태그 |
| calendar-cell | 10px | 캘린더 칸 |

| 항목 | 값 |
| --- | --- |
| 화면 좌우 여백 (앱) | 20~22px |
| 카드 안쪽 (앱) | 14px 16px |
| 카드 사이 (앱) | 10~14px |
| 버튼 높이 (앱) | 50px (보조 44px) |
| 하단 탭 높이 | 68px |
| 콘솔 사이드바 | 232~248px |
| 콘솔 본문 여백 | 28px 32px |
| 콘솔 카드 안쪽 | 18px 20px |
| 콘솔 그리드 간격 | 14px |
| 터치·클릭 영역 | 최소 44px |

그림자는 쓰지 않습니다. 면 구분은 1px `line` 테두리와 바탕색 차이로만 합니다.

### 1-5. 아이콘

선 굵기 1.8의 24 격자 선 아이콘. 구현은 shadcn/ui 기본인 `lucide-react`로 대응합니다.

| 시안 아이콘 | lucide-react | 쓰는 곳 |
| --- | --- | --- |
| home | House | 홈 탭 |
| compass | Compass | 탐색 탭 |
| qr | QrCode | 인증 탭 |
| book | BookOpen | 기록 탭 |
| user | User | 내 정보 탭 |
| back | ChevronLeft | 뒤로 |
| chev | ChevronRight | 목록 이동 |
| check | Check | 완료·선택 |
| pin | MapPin | 위치 확인 |
| walk | Footprints | 도보 |
| bus | Bus | 버스 |
| search | Search | 검색 |
| map | Map | 지도 보기 |
| clock | Clock | 소멸 예정 |
| info | Info | 추천 이유 |
| ticket | Ticket | 쿠폰 |
| link | Link | 기관 링크 |
| bell | Bell | 알림 |
| gear | Settings | 설정 |
| volume | Volume2 · Square(멈추기) | 음성으로 듣기 (명세 13, 시안에 없음 — 추가) |

이모지는 아이콘으로 쓰지 않습니다. 아이콘만 있는 버튼에는 `aria-label`을 붙입니다.

---

## 2. 컴포넌트

| 컴포넌트 | 위치 | 변형 · 상태 | 시안 기준 값 |
| --- | --- | --- | --- |
| Button | packages/ui | primary · outline · text · navy · provider(kakao/naver/apple) · disabled | 높이 50(앱)/44(콘솔), 둥글기 12/10, 15px 700 |
| Chip | packages/ui | on(주요색 채움) · off(흰 바탕 1.5px 테두리) | 높이 40, pill, 14px 700, aria-pressed |
| Tag | packages/ui | mint · white · warn · navy · blue · danger · neutral | 12px 700, 4×9 여백, 둥글기 10 |
| Card / Section | packages/ui | 기본 · 강조(2px 주요색 테두리) · 점선(대안·토글) | 흰 바탕, 1px line, 둥글기 16 |
| OptionCard | packages/ui | radio · checkbox · 선택(민트 바탕 + 2px 주요색) | 높이 64 이상, 제목 15 + 설명 12.5 |
| OptionButton | packages/ui | 선택 · 미선택 | 높이 76, 16px 700, 왼쪽 정렬 (MBTI 문항) |
| ProgressBar | packages/ui | — | 높이 6, 둥글기 3, role=progressbar |
| TopBar | packages/ui | 뒤로 · 제목 · 오른쪽 동작 | 높이 44 |
| TabBar | apps/youth | 5탭, 선택 시 주요색·700 | 높이 68, 아이콘 22 + 11px |
| Calendar | packages/ui | 참여(민트+점) · 신청(점선) · 오늘(채움/테두리) · 선택(남색 링) | 칸 높이 36, 7열, 간격 3~4 |
| KVRow | packages/ui | — | 라벨 76px 고정 + 값, 13px, 위 구분선 |
| LedgerRow | packages/ui | 적립(주요색) · 차감(ink) · 예정(sub) | 날짜 40px + 내용 + 금액 |
| Hero (navy) | packages/ui | 잔액 · 결과 · 오늘 적립 | 남색 바탕, 보조 글자 #C9D4EA, 숫자 32~40 |
| Notice | packages/ui | mint · warn · neutral · AI 제안 | 둥글기 12~14, 13~14px |
| ToggleSwitch | packages/ui | on · off | 48×28, role=switch |
| Segmented | packages/ui | 선택(남색 채움) · 미선택 | 높이 34~40, 둥글기 8~10 |
| KpiTile | apps/console → ui | 기본 · 실시간 배지 | 라벨 13.5 / 숫자 32 / 설명 12.5 |
| LineChart · HBarChart · StackedBar · DualBar | packages/ui/charts | 1계열 #1F5BD8, 2계열 #A9C3EE, 3계열 #C4CAD4 | 선 2.5px, 점 4.5px + 흰 테두리, 막대 끝 둥글기 4, 값은 글자로 함께 |
| DataTable | packages/ui | 선택 행(연파랑) · 가로 스크롤 | 최소폭 680~720, 헤더 12.5 700 |
| ProposalCard | apps/console | 대기 · 승인됨 · 반려됨 (되돌리기) | L 등급 태그 + 근거 + 목록 + 버튼 3 |
| Sidebar | apps/console | 선택 · 배지(승인 대기 수) | 남색, 항목 높이 44, 아이콘 18 |
| QrGrid | apps/console | 60초마다 새 토큰 | 25×25 칸, 400px, 남색/흰색 |

공통 규칙
- 버튼·링크·입력은 실제 `<button>`, `<a>`, `<input>`+`<label>`로 만듭니다. 선택형은 `aria-pressed` 또는 `role="radio|checkbox|switch"` + `aria-checked`.
- 터치 영역 최소 44px. 포커스 테두리는 지우지 않습니다.
- 숫자(포인트·금액·시간)는 줄바꿈하지 않습니다.

---

## 3. 청년 앱 화면 (25)

하단 탭: 홈 · 탐색 · 인증 · 기록 · 내 정보. 홈 탭은 언제나 첫 화면(`/`).

| # | 시안 | 경로 | 파일 (apps/youth/src/) | 주요 컴포넌트 | 명세 |
| --- | --- | --- | --- | --- | --- |
| 1 | [소셜 로그인 가입](https://claude.ai/artifact/PgB6FNTymF51QxACWKJBdB#artboard-Signup) | `/signup` | `app/(auth)/signup/page.tsx` | BrandMark · Button(kakao·naver·apple·google) · PointBadge(+500P) | [01](../specs/01-auth.md) |
| 2 | [첫 화면 (참여 전)](https://claude.ai/artifact/PgB6FNTymF51QxACWKJBdB#artboard-Home) | `/` | `app/(tabs)/page.tsx` | Chip(toggle) ×8 · ModeOption ×4 · Button · PromoBanner(navy) | [02](../specs/02-home.md) |
| 3 | [MBTI 성향 테스트 · 시작](https://claude.ai/artifact/PgB6FNTymF51QxACWKJBdB#artboard-MbtiTest) | `/survey/mbti` | `app/survey/mbti/page.tsx` | Tag · PointBanner · InfoCard · Button ×3 | [03](../specs/03-survey-mbti.md) |
| 3-1 | [MBTI 문항 (5 / 12)](https://claude.ai/artifact/PgB6FNTymF51QxACWKJBdB#artboard-MbtiQuestion) | `/survey/mbti (question 단계)` | `app/survey/mbti/page.tsx` | TopBar(이전·제목·진행) · ProgressBar · OptionButton ×2 | [03](../specs/03-survey-mbti.md) |
| 3-2 | [MBTI 결과 · 추천 반영](https://claude.ai/artifact/PgB6FNTymF51QxACWKJBdB#artboard-MbtiResult) | `/survey/mbti (result 단계)` | `app/survey/mbti/page.tsx` | PointBanner · ResultHero(navy) · AxisBar ×4 · Button ×3 | [03](../specs/03-survey-mbti.md) |
| 4 | [생활 설문 10문항](https://claude.ai/artifact/PgB6FNTymF51QxACWKJBdB#artboard-Survey) | `/survey/life` | `app/survey/life/page.tsx` | TopBar · ProgressBar · OptionCard(radio·checkbox) · DashedToggle · Button · SummaryList | [03](../specs/03-survey-mbti.md) |
| 5 | [오늘의 할 일 3개](https://claude.ai/artifact/PgB6FNTymF51QxACWKJBdB#artboard-Today) | `/today` | `app/(tabs)/today/page.tsx` | ContextBar · Tag(navy) · TodoCard ×1~3 · ReasonRow | [04](../specs/04-recommend.md) |
| 5-1 | [추천 이유 보기](https://claude.ai/artifact/PgB6FNTymF51QxACWKJBdB#artboard-WhyRec) | `/today/why?id=` | `app/(tabs)/today/why/page.tsx` | TopBar · MintNotice · KVRow ×5 · StepPill ×4 · Chip ×4 | [04](../specs/04-recommend.md) |
| 6 | [탐색 · 행사 목록](https://claude.ai/artifact/PgB6FNTymF51QxACWKJBdB#artboard-Explore) | `/explore` | `app/(tabs)/explore/page.tsx` | SearchField · FilterChip ×5 · Segmented(단계 6) · EventListItem | [04](../specs/04-recommend.md) |
| 7 | [현장 미리보기](https://claude.ai/artifact/PgB6FNTymF51QxACWKJBdB#artboard-Detail) | `/event?id=` | `app/event/page.tsx` | TopBar · Tag ×3 · RawBlock(원문 그대로) · PreviewCard(AI 요약·근거) · QuoteCard · StatPair · StickyFooterButton | [05](../specs/05-preview.md) |
| 8 | [이동 비용 · 2단계 활동](https://claude.ai/artifact/PgB6FNTymF51QxACWKJBdB#artboard-TravelCost) | `/event/cost?id=` | `app/event/cost/page.tsx` | TopBar · Tag ×3 · KVRow ×4 · MintNotice · AltLink(dashed) · PreviewCard · Footnote · StickyFooterButton | [06](../specs/06-travel-cost.md) |
| 8-1 | [신청 완료](https://claude.ai/artifact/PgB6FNTymF51QxACWKJBdB#artboard-Applied) | `/event/applied?id=` | `app/event/applied/page.tsx` | SuccessIcon · KVRow ×4 · InfoNote · Button ×2 | [06](../specs/06-travel-cost.md) |
| 9 | [QR 인증](https://claude.ai/artifact/PgB6FNTymF51QxACWKJBdB#artboard-QR) | `/checkin` | `app/(tabs)/checkin/page.tsx` | ScannerFrame(navy) · LocationBadge · Button ×2 | [07](../specs/07-checkin.md) |
| 10 | [출석 캘린더 · 도장 → 적립](https://claude.ai/artifact/PgB6FNTymF51QxACWKJBdB#artboard-Attendance) | `/checkin/attendance` | `app/(tabs)/checkin/attendance/page.tsx` | SuccessBanner · Calendar(month) · BonusNotice(orange) · Button · PointsHero(navy) · LinkCard | [08](../specs/08-attendance.md) |
| 11 | [참여 인증 완료 · 어땠나요?](https://claude.ai/artifact/PgB6FNTymF51QxACWKJBdB#artboard-CheckinDone) | `/checkin/done?id=` | `app/(tabs)/checkin/done/page.tsx` | SuccessIcon · PointsSummary · FeedbackChoice ×3 · Textarea · Button | [09](../specs/09-feedback-next-step.md) |
| 12 | [다음 걸음 추천](https://claude.ai/artifact/PgB6FNTymF51QxACWKJBdB#artboard-NextStep) | `/checkin/next` | `app/(tabs)/checkin/next/page.tsx` | Header · (시안 전용) Segmented ×3 · NextCard(main·alt) · InfoNote · Button | [09](../specs/09-feedback-next-step.md) |
| 13 | [첫 화면 (참여 후)](https://claude.ai/artifact/PgB6FNTymF51QxACWKJBdB#artboard-HomeAfter) | `/ (참여 후 상태)` | `app/(tabs)/page.tsx` | Home과 같음 + 잔액 링크 · 안내 문구 교체 · 배너 없음 | [02](../specs/02-home.md) |
| 14 | [적립 확인 중](https://claude.ai/artifact/PgB6FNTymF51QxACWKJBdB#artboard-PointHold) | `/me/points/hold?id=` | `app/(tabs)/me/points/hold/page.tsx` | TopBar · HoldCard · KVRow ×3 · Button ×2 | [07](../specs/07-checkin.md) |
| 15 | [포인트 · 원장 내역](https://claude.ai/artifact/PgB6FNTymF51QxACWKJBdB#artboard-Wallet) | `/me/points` | `app/(tabs)/me/points/page.tsx` | BalanceHero(navy) · ExpiryNotice(orange) · LedgerRow · Footnote | [10](../specs/10-points-coupons.md) |
| 15-1 | [쿠폰 교환](https://claude.ai/artifact/PgB6FNTymF51QxACWKJBdB#artboard-Exchange) | `/me/coupons` | `app/(tabs)/me/coupons/page.tsx` | TopBar · ShopCard(강조 1개) · Footnote | [10](../specs/10-points-coupons.md) |
| 15-2 | [쿠폰 패스](https://claude.ai/artifact/PgB6FNTymF51QxACWKJBdB#artboard-CouponPass) | `/me/coupons/pass?id=` | `app/(tabs)/me/coupons/pass/page.tsx` | TopBar · CouponTicket(바코드·번호) · KVRow ×3 · Button(navy) | [10](../specs/10-points-coupons.md) |
| 16 | [기록 · 문화 다이어리](https://claude.ai/artifact/PgB6FNTymF51QxACWKJBdB#artboard-Diary) | `/diary` | `app/(tabs)/diary/page.tsx` | LadderBars · StatTile ×3 · DiaryCard · Footnote | [09](../specs/09-feedback-next-step.md) |
| 17 | [내 정보 · 출석 캘린더](https://claude.ai/artifact/PgB6FNTymF51QxACWKJBdB#artboard-Me) | `/me` | `app/(tabs)/me/page.tsx` | ProfileHero(navy) · PillNav · Calendar(selectable) · DayDetail · LinkCard(mint) | [08](../specs/08-attendance.md) |
| 18 | [월 1회 상태 체크](https://claude.ai/artifact/PgB6FNTymF51QxACWKJBdB#artboard-StatusCheck) | `/survey/status` | `app/survey/status/page.tsx` | TopBar · ChoiceGroup ×3 · InfoNote · Button | [03](../specs/03-survey-mbti.md) |
| 19 | [설정 · 알림 · 개인정보](https://claude.ai/artifact/PgB6FNTymF51QxACWKJBdB#artboard-Settings) | `/me/settings` | `app/(tabs)/me/settings/page.tsx` | TopBar · ToggleRow ×3 · ListRow · LinkInfoCard | [01](../specs/01-auth.md) |

### 화면별 데이터 연결

| 화면 | 데이터 · API |
| --- | --- |
| [소셜 로그인 가입](https://claude.ai/artifact/PgB6FNTymF51QxACWKJBdB#artboard-Signup) | auth 컨테이너 OAuth → `POST /api/auth/callback` → `profiles` 생성 · `award_points(signup)` |
| [첫 화면 (참여 전)](https://claude.ai/artifact/PgB6FNTymF51QxACWKJBdB#artboard-Home) | `profiles.today_mode`, `profiles.interests` (Supabase 직접 갱신, RLS 본인) · MBTI 완료 여부 `mbti_results` |
| [MBTI 성향 테스트 · 시작](https://claude.ai/artifact/PgB6FNTymF51QxACWKJBdB#artboard-MbtiTest) | `survey_questions(survey_code='mbti')` · `PUT /api/mbti` |
| [MBTI 문항 (5 / 12)](https://claude.ai/artifact/PgB6FNTymF51QxACWKJBdB#artboard-MbtiQuestion) | 답은 단계마다 로컬 상태 → 12번째에서 한 번에 저장 |
| [MBTI 결과 · 추천 반영](https://claude.ai/artifact/PgB6FNTymF51QxACWKJBdB#artboard-MbtiResult) | `mbti_results` 저장 · `complete_survey('mbti')` (+300P 1회) |
| [생활 설문 10문항](https://claude.ai/artifact/PgB6FNTymF51QxACWKJBdB#artboard-Survey) | `PUT /api/survey/life` (문항마다) · 완료 시 `complete_survey('life')` · api가 `user_preferences` 갱신 |
| [오늘의 할 일 3개](https://claude.ai/artifact/PgB6FNTymF51QxACWKJBdB#artboard-Today) | `recommendations` (Supabase 직접, 오늘 날짜) · 없으면 `GET /api/recommend` (규칙 기반 즉시 생성) |
| [추천 이유 보기](https://claude.ai/artifact/PgB6FNTymF51QxACWKJBdB#artboard-WhyRec) | `recommendations.reason` · 근거(성향·설문·4주 습관)는 `GET /api/recommend/why?id=` · ‘맞지 않아요’ → `activity_log(dismiss)` |
| [탐색 · 행사 목록](https://claude.ai/artifact/PgB6FNTymF51QxACWKJBdB#artboard-Explore) | `events`(published) + `travel_estimates` · 필터는 URL 쿼리로 유지 |
| [현장 미리보기](https://claude.ai/artifact/PgB6FNTymF51QxACWKJBdB#artboard-Detail) | `GET /api/events/:id/preview` (원문 값 + `event_previews` + 근거 링크 + 소감 2건) |
| [이동 비용 · 2단계 활동](https://claude.ai/artifact/PgB6FNTymF51QxACWKJBdB#artboard-TravelCost) | `GET /api/travel-cost/:eventId` (경로 API 캐시 `travel_estimates` + `fare_table`) |
| [신청 완료](https://claude.ai/artifact/PgB6FNTymF51QxACWKJBdB#artboard-Applied) | `POST /api/applications` · 취소 `PATCH /api/applications/:eventId` |
| [QR 인증](https://claude.ai/artifact/PgB6FNTymF51QxACWKJBdB#artboard-QR) | 카메라(Capacitor 바코드 플러그인) + 위치 → `POST /api/checkin` |
| [출석 캘린더 · 도장 → 적립](https://claude.ai/artifact/PgB6FNTymF51QxACWKJBdB#artboard-Attendance) | `POST /api/attendance` → 최근 7일 출석 수 · 오늘 적립 합계 |
| [참여 인증 완료 · 어땠나요?](https://claude.ai/artifact/PgB6FNTymF51QxACWKJBdB#artboard-CheckinDone) | `POST /api/feedback` (`submit_feedback` → +50P, 단계 규칙) |
| [다음 걸음 추천](https://claude.ai/artifact/PgB6FNTymF51QxACWKJBdB#artboard-NextStep) | `GET /api/next-step` (단계 규칙 + `candidate_events` 재정렬) |
| [첫 화면 (참여 후)](https://claude.ai/artifact/PgB6FNTymF51QxACWKJBdB#artboard-HomeAfter) | 오늘 정상 인증 여부(`checkins`), 잔액(`point_balances`) |
| [적립 확인 중](https://claude.ai/artifact/PgB6FNTymF51QxACWKJBdB#artboard-PointHold) | `point_holds` (본인) · 확인 요청 `POST /api/points/holds/:id/appeal` |
| [포인트 · 원장 내역](https://claude.ai/artifact/PgB6FNTymF51QxACWKJBdB#artboard-Wallet) | `point_balances`, `points_ledger`, `point_holds` (Supabase 직접, RLS 본인) |
| [쿠폰 교환](https://claude.ai/artifact/PgB6FNTymF51QxACWKJBdB#artboard-Exchange) | `partners`·`coupons` + 정렬 `GET /api/coupons/nearby` · 교환 `POST /api/redeem` |
| [쿠폰 패스](https://claude.ai/artifact/PgB6FNTymF51QxACWKJBdB#artboard-CouponPass) | `coupon_issues` · 사용 처리 `POST /api/coupons/:id/use` (상점 PIN) |
| [기록 · 문화 다이어리](https://claude.ai/artifact/PgB6FNTymF51QxACWKJBdB#artboard-Diary) | `checkins`+`events`+`feedback` (본인) · `profiles.current_stage` |
| [내 정보 · 출석 캘린더](https://claude.ai/artifact/PgB6FNTymF51QxACWKJBdB#artboard-Me) | `attendance`, `checkins`, `applications` 월 단위 조회 |
| [월 1회 상태 체크](https://claude.ai/artifact/PgB6FNTymF51QxACWKJBdB#artboard-StatusCheck) | `PUT /api/survey/status_check` · `complete_survey('status_check')` (+100P 월 1회) |
| [설정 · 알림 · 개인정보](https://claude.ai/artifact/PgB6FNTymF51QxACWKJBdB#artboard-Settings) | `profiles.notify_prefs` · 기관 링크 해제 · 탈퇴 `DELETE /api/account` |

## 4. 기관 콘솔 화면 (11)

사이드바 10메뉴: 현황 · 승인함(대기 수 배지) · 행사·미션 · 단계·사다리 설정 · 포인트·예산 · 설문 응답 집계 · AI 에이전트 · 음성 지원(6장, 시안 추가 필요) · 성과 리포트 · 감사 로그.

| # | 시안 | 경로 | 파일 (apps/console/src/) | 주요 컴포넌트 | 명세 |
| --- | --- | --- | --- | --- | --- |
| 1 | [현황](https://claude.ai/artifact/82yyUMYhPciBp3Stzxunvt#artboard-Overview) | `/` | `app/(main)/page.tsx` | KpiTile ×4 · LineChart · HBarChart ×2 · StackedBar · AiSuggestion · ApprovalRow | [11](../specs/11-console-approvals.md) |
| 2 | [승인함](https://claude.ai/artifact/82yyUMYhPciBp3Stzxunvt#artboard-Approvals) | `/approvals` | `app/(main)/approvals/page.tsx` | ProposalCard(대기·승인됨·반려됨) · HoldRow · Segmented | [11](../specs/11-console-approvals.md) |
| 3 | [행사·미션](https://claude.ai/artifact/82yyUMYhPciBp3Stzxunvt#artboard-Events) | `/events` | `app/(main)/events/page.tsx` | Segmented ×2 · DataTable(선택 행) · DetailPanel(원문·AI 미리보기·루브릭) · LinkGenerator · KpiInline | [11](../specs/11-console-approvals.md) |
| 4 | [단계·사다리 설정](https://claude.ai/artifact/82yyUMYhPciBp3Stzxunvt#artboard-Ladder) | `/ladder` | `app/(main)/ladder/page.tsx` | StageCard ×5 · BandBar · DataTable ×2 | [11](../specs/11-console-approvals.md) |
| 5 | [포인트·예산](https://claude.ai/artifact/82yyUMYhPciBp3Stzxunvt#artboard-Points) | `/points` | `app/(main)/points/page.tsx` | KpiTile ×4 · DataTable ×3 · HBarChart | [12](../specs/12-reports-audit.md) |
| 6 | [설문 응답 집계](https://claude.ai/artifact/82yyUMYhPciBp3Stzxunvt#artboard-SurveyAgg) | `/surveys` | `app/(main)/surveys/page.tsx` | KpiTile ×4 · DualBar ×4 · HBarChart · DataTable | [12](../specs/12-reports-audit.md) |
| 7 | [AI 에이전트](https://claude.ai/artifact/82yyUMYhPciBp3Stzxunvt#artboard-Agents) | `/agents` | `app/(main)/agents/page.tsx` | KpiTile ×4 · DataTable ×2 · RuleList | [12](../specs/12-reports-audit.md) |
| 8 | [성과 리포트](https://claude.ai/artifact/82yyUMYhPciBp3Stzxunvt#artboard-Report) | `/reports` | `app/(main)/reports/page.tsx` | KpiTile ×3 · FunnelBars · DataTable · DraftCard · Segmented | [12](../specs/12-reports-audit.md) |
| 9 | [감사 로그](https://claude.ai/artifact/82yyUMYhPciBp3Stzxunvt#artboard-Audit) | `/audit` | `app/(main)/audit/page.tsx` | Segmented ×2 · SearchField · DataTable · Footnote | [12](../specs/12-reports-audit.md) |
| 10 | [모바일 승인함](https://claude.ai/artifact/82yyUMYhPciBp3Stzxunvt#artboard-MobileApprovals) | `/m/approvals` | `app/m/approvals/page.tsx` | HeaderNavy · ProposalCardCompact · LinkCard | [11](../specs/11-console-approvals.md) |
| 11 | [현장 QR 화면](https://claude.ai/artifact/82yyUMYhPciBp3Stzxunvt#artboard-QrDisplay) | `/kiosk/qr?site=` | `app/kiosk/qr/page.tsx` | QrGrid · Countdown · StatTile · InviteCard | [07](../specs/07-checkin.md) |

### 화면별 데이터 연결

| 화면 | 데이터 · API |
| --- | --- |
| [현황](https://claude.ai/artifact/82yyUMYhPciBp3Stzxunvt#artboard-Overview) | `v_org_*` 집계 뷰 + `org_live_counters` 실시간 구독 |
| [승인함](https://claude.ai/artifact/82yyUMYhPciBp3Stzxunvt#artboard-Approvals) | `agent_proposals` · `decide_proposal()` · 보류 목록 `v_org_holds`(신규) · `decide_hold()` |
| [행사·미션](https://claude.ai/artifact/82yyUMYhPciBp3Stzxunvt#artboard-Events) | `events`, `event_sources`, `event_previews`, `org_links` |
| [단계·사다리 설정](https://claude.ai/artifact/82yyUMYhPciBp3Stzxunvt#artboard-Ladder) | `point_rules`, 규칙 상수(`packages/core/domain`) · 변경은 L3 제안 생성 |
| [포인트·예산](https://claude.ai/artifact/82yyUMYhPciBp3Stzxunvt#artboard-Points) | `point_rules`, `org_budgets`(신규), 제휴 집계, 원장 익명 뷰 `v_org_ledger_recent`(신규) |
| [설문 응답 집계](https://claude.ai/artifact/82yyUMYhPciBp3Stzxunvt#artboard-SurveyAgg) | `v_org_mbti_axes`, `v_org_survey_answers` |
| [AI 에이전트](https://claude.ai/artifact/82yyUMYhPciBp3Stzxunvt#artboard-Agents) | `agents`, `agent_runs`, `agent_permissions` |
| [성과 리포트](https://claude.ai/artifact/82yyUMYhPciBp3Stzxunvt#artboard-Report) | 집계 뷰 + 리포트 초안(`agent_proposals.kind='report_submit'`) · PDF `GET /api/admin/report.pdf` |
| [감사 로그](https://claude.ai/artifact/82yyUMYhPciBp3Stzxunvt#artboard-Audit) | `audit_log` (기관 범위) · CSV `GET /api/admin/audit.csv` |
| [모바일 승인함](https://claude.ai/artifact/82yyUMYhPciBp3Stzxunvt#artboard-MobileApprovals) | `agent_proposals` · `decide_proposal()` |
| [현장 QR 화면](https://claude.ai/artifact/82yyUMYhPciBp3Stzxunvt#artboard-QrDisplay) | `GET /api/kiosk/qr-token?site=` (기기 토큰 인증, 60초마다) · `org_live_counters` |

---

## 5. 시안에서 구현으로 옮길 때 다른 점

시안은 흐름을 보여 주려고 일부 화면을 나눠 그렸거나, 시연용 동작을 넣었습니다. 구현에서 달라지는 곳은 여기에만 적습니다.

**청년 앱**

| 화면 | 메모 |
| --- | --- |
| [소셜 로그인 가입](https://claude.ai/artifact/PgB6FNTymF51QxACWKJBdB#artboard-Signup) | 제공사 버튼 색은 각 사 가이드 색 그대로. 약관 문구 링크 연결 |
| [첫 화면 (참여 전)](https://claude.ai/artifact/PgB6FNTymF51QxACWKJBdB#artboard-Home) | MBTI를 끝냈으면 배너 숨김. 관심 0개여도 진행 가능 |
| [MBTI 성향 테스트 · 시작](https://claude.ai/artifact/PgB6FNTymF51QxACWKJBdB#artboard-MbtiTest) | 시안 3·3-1·3-2는 한 경로 안의 단계(intro → question → result / input). 경로를 나누지 않음 |
| [MBTI 문항 (5 / 12)](https://claude.ai/artifact/PgB6FNTymF51QxACWKJBdB#artboard-MbtiQuestion) | 고르면 바로 다음 문항. 이전 버튼으로 수정 가능 |
| [MBTI 결과 · 추천 반영](https://claude.ai/artifact/PgB6FNTymF51QxACWKJBdB#artboard-MbtiResult) | 다시 하면 포인트 안내 문구를 ‘처음 한 번만’으로 바꿈 |
| [생활 설문 10문항](https://claude.ai/artifact/PgB6FNTymF51QxACWKJBdB#artboard-Survey) | 건너뛴 문항은 ‘건너뜀’으로 요약에 표시 |
| [오늘의 할 일 3개](https://claude.ai/artifact/PgB6FNTymF51QxACWKJBdB#artboard-Today) | 카드 테두리 강조(2px)는 1순위 1개만. 단계별 태그 색: 0 흰색·1 민트·2 주황·3 남색 |
| [추천 이유 보기](https://claude.ai/artifact/PgB6FNTymF51QxACWKJBdB#artboard-WhyRec) | 근거 값은 코드가 만든 사실만. LLM 문장은 ‘이유 한 줄’에만 |
| [탐색 · 행사 목록](https://claude.ai/artifact/PgB6FNTymF51QxACWKJBdB#artboard-Explore) | ‘지도로 보기’는 2차(Could). 첫 구현은 목록만 |
| [현장 미리보기](https://claude.ai/artifact/PgB6FNTymF51QxACWKJBdB#artboard-Detail) | 원문 블록은 수정 불가 표시. 동적 경로 대신 `?id=` (정적 빌드) |
| [이동 비용 · 2단계 활동](https://claude.ai/artifact/PgB6FNTymF51QxACWKJBdB#artboard-TravelCost) | 금액은 코드 계산값만 표시. 기후동행카드 보유 시 교통비 0원 |
| [신청 완료](https://claude.ai/artifact/PgB6FNTymF51QxACWKJBdB#artboard-Applied) | 취소 시 확인 시트 한 번 |
| [QR 인증](https://claude.ai/artifact/PgB6FNTymF51QxACWKJBdB#artboard-QR) | 시안의 ‘인증되면’ 버튼은 실제로는 자동 이동. 실패 3종(만료·50m 밖·이미 인증) 안내 화면 추가 |
| [출석 캘린더 · 도장 → 적립](https://claude.ai/artifact/PgB6FNTymF51QxACWKJBdB#artboard-Attendance) | 도장 전·후 두 상태가 한 화면. 홈 탭으로 가면 ‘참여 후’ 첫 화면 |
| [참여 인증 완료 · 어땠나요?](https://claude.ai/artifact/PgB6FNTymF51QxACWKJBdB#artboard-CheckinDone) | 소감은 200자 제한, 이름 없이 다음 사람 미리보기에 쓰일 수 있음 고지 |
| [다음 걸음 추천](https://claude.ai/artifact/PgB6FNTymF51QxACWKJBdB#artboard-NextStep) | 시안의 3개 탭은 세 경우를 보여 주기 위한 것. 실제 화면은 사용자가 남긴 답 1개에 맞는 내용만 보여 주고 탭은 없음 |
| [첫 화면 (참여 후)](https://claude.ai/artifact/PgB6FNTymF51QxACWKJBdB#artboard-HomeAfter) | 같은 경로·같은 컴포넌트. 상태만 다름 |
| [적립 확인 중](https://claude.ai/artifact/PgB6FNTymF51QxACWKJBdB#artboard-PointHold) | ‘부정’, ‘의심’ 같은 말은 청년 화면에 쓰지 않음 |
| [포인트 · 원장 내역](https://claude.ai/artifact/PgB6FNTymF51QxACWKJBdB#artboard-Wallet) | 보류 건수가 0이면 링크 숨김 |
| [쿠폰 교환](https://claude.ai/artifact/PgB6FNTymF51QxACWKJBdB#artboard-Exchange) | 잔액 부족이면 교환 버튼 비활성 + 부족한 포인트 표시 |
| [쿠폰 패스](https://claude.ai/artifact/PgB6FNTymF51QxACWKJBdB#artboard-CouponPass) | 시안의 ‘직원 확인’ 버튼은 상점 PIN 4자리 입력 시트로 구현 (청년이 혼자 처리 못 하게) |
| [기록 · 문화 다이어리](https://claude.ai/artifact/PgB6FNTymF51QxACWKJBdB#artboard-Diary) | 기록 0건이면 ‘첫 기록은 QR 인증 후 생겨요’ 빈 상태 |
| [내 정보 · 출석 캘린더](https://claude.ai/artifact/PgB6FNTymF51QxACWKJBdB#artboard-Me) | 날짜 선택은 로컬 상태. 월 이동 ‹ › 동작 |
| [월 1회 상태 체크](https://claude.ai/artifact/PgB6FNTymF51QxACWKJBdB#artboard-StatusCheck) | 진단 아님 문구 고정. 결과를 청년에게 점수로 보여 주지 않음 |
| [설정 · 알림 · 개인정보](https://claude.ai/artifact/PgB6FNTymF51QxACWKJBdB#artboard-Settings) | 탈퇴는 확인 2단계. 원장은 법정 보관 후 익명화 |

**기관 콘솔**

| 화면 | 메모 |
| --- | --- |
| [현황](https://claude.ai/artifact/82yyUMYhPciBp3Stzxunvt#artboard-Overview) | ‘방금 +1’ 배지는 realtime 이벤트 후 5초간 표시 |
| [승인함](https://claude.ai/artifact/82yyUMYhPciBp3Stzxunvt#artboard-Approvals) | ‘고쳐서 승인’은 payload 편집 시트 후 승인 |
| [행사·미션](https://claude.ai/artifact/82yyUMYhPciBp3Stzxunvt#artboard-Events) | 원문 값은 읽기 전용. 미리보기 수정 시 `status='edited'` |
| [단계·사다리 설정](https://claude.ai/artifact/82yyUMYhPciBp3Stzxunvt#artboard-Ladder) | 화면에서 직접 수정 불가. ‘변경 제안하기’만 |
| [포인트·예산](https://claude.ai/artifact/82yyUMYhPciBp3Stzxunvt#artboard-Points) | 청년 ID는 해시 앞 4자리만 (U-3F2A) |
| [설문 응답 집계](https://claude.ai/artifact/82yyUMYhPciBp3Stzxunvt#artboard-SurveyAgg) | 5명 미만 칸은 ‘—’ 표시 |
| [AI 에이전트](https://claude.ai/artifact/82yyUMYhPciBp3Stzxunvt#artboard-Agents) | 비용은 `agent_runs.cost_won` 월 합계 |
| [성과 리포트](https://claude.ai/artifact/82yyUMYhPciBp3Stzxunvt#artboard-Report) | 제출은 L2 승인 후 |
| [감사 로그](https://claude.ai/artifact/82yyUMYhPciBp3Stzxunvt#artboard-Audit) | 무한 스크롤 대신 페이지 50행 |
| [모바일 승인함](https://claude.ai/artifact/82yyUMYhPciBp3Stzxunvt#artboard-MobileApprovals) | 같은 콘솔 빌드의 좁은 화면 전용 경로 |
| [현장 QR 화면](https://claude.ai/artifact/82yyUMYhPciBp3Stzxunvt#artboard-QrDisplay) | QR 비밀값은 브라우저에 두지 않음. 서버가 만든 토큰만 받아 그림 |
| 유저 관리 (`/users`, 시안 없음 — 2026-12-07 사용자 요청) | 사이드바 맨 아래 ‘유저 관리’. 역할별 인원 타일 4개 + 역할 필터(전체·관리자·담당자·보기 전용·청년) + 표. 운영자는 O-XXXX(실제 로그인이면 이메일), 청년은 U-XXXX·가입·단계·참여 수·마지막 참여·상태만(닉네임·연령대·연락처 없음). 기존 콘솔 컴포넌트·토큰만 사용 |

**공통**
- 시안의 `[역삼동]`, `[구립도서관]`, `[운영자 이름]` 같은 대괄호 값은 실제 데이터로 채웁니다.
- 시안 숫자(42명, 32.3%, 4,600P 등)는 화면 구성 확인용입니다. 실제 화면은 API 값만 씁니다.
- 빈 상태·불러오는 중·오류 상태는 시안에 없으므로 컴포넌트 공통 규칙으로 만듭니다: 빈 상태는 한 문장 + 다음 행동 버튼, 불러오는 중은 카드 모양 자리표시(skeleton), 오류는 다시 시도 버튼.

## 6. 음성 지원 디자인 (명세 13 · 결정 0007)

시안에는 아직 없는 영역입니다. 아래 규칙이 정본이며, 시안 캔버스에 옮길 때(7장 절차) 이 표를 기준으로 그립니다. **새 색·크기는 만들지 않고 1장 토큰만 씁니다.**

### 6-1. 원칙

| 원칙 | 화면에서 |
| --- | --- |
| 소리는 화면과 함께 | 읽는 내용은 늘 화면에도 글로 있다. 음성 길잡이(V2)의 답도 자막으로 보인다 |
| 자동 재생 없음 | 늘 ‘듣기’·마이크 버튼을 눌러야 시작. 화면을 떠나면 멈춤 |
| 지금 상태가 늘 보임 | 듣는 중 · 생각 중 · 읽는 중 · 멈춤을 아이콘 + 글자 + `aria-live`로 함께 표시 (색만으로 구분 금지) |
| 말은 짧고 천천히 | 한 번에 2~3문장, 한 문장 30자 안. 기본 말 빠르기 0.95, ‘천천히’ 0.85 (AI_Voice D49) |
| 소리로만 결정하지 않음 | 인증 · 적립 · 신청 · 보내기는 화면 버튼으로만 |
| 녹음은 남기지 않음 | 마이크 화면에 “말한 소리는 글로 바꾼 뒤 바로 지워요” 고정 문구 |

### 6-2. 상태 표시 (토큰 매핑)

| 상태 | 아이콘 (lucide) | 글자 | 색 토큰 | 움직임 |
| --- | --- | --- | --- | --- |
| 대기 | Volume2 · Mic | 듣기 · 말하기 | `surface` 바탕 · `line` 테두리 · `ink` 글자 | 없음 |
| 읽는 중 | Square(멈추기) | 읽는 중 · 멈추기 | `primary-soft` 바탕 · `primary` 글자 | 없음 |
| 듣는 중 (V1·V2) | Mic | 듣고 있어요 | `primary` 바탕 · `surface` 글자 | 바깥 고리 1.2초 맥동 |
| 생각 중 (V2) | Loader | 찾고 있어요 | `bg-app` 바탕 · `sub` 글자 | 점 3개 순서대로 |
| 다시 말해 주세요 | MicOff | 잘 못 들었어요 | `warn-soft` 바탕 · `warn` 글자 | 없음 |
| 사람에게 연결 (V2) | HeartHandshake | 함께 이야기할 사람 | `surface` · 2px `primary` 테두리 | 없음 |

- 시트·모달의 뒤 배경은 토큰 색에 투명도만 더해 쓴다(예: `backdrop:bg-ink/40`). 새 색을 만들지 않는다.
- `prefers-reduced-motion`이면 맥동·점 애니메이션 없이 글자로만 표시합니다. 그래서 MicButton은 늘 VoiceStatus와 함께 둡니다(눌림 상태를 글자로 알림).
- 상태 글자는 `aria-live="polite"`. 스크린리더가 켜져 있어도 ‘듣기’는 그대로 동작합니다(겹침은 사용자가 고름).

### 6-3. 컴포넌트

| 컴포넌트 | 위치 | 단계 | 시안 기준 값 |
| --- | --- | --- | --- |
| ListenButton | apps/youth (→ ui) | V0 ✅ | Button outline · 높이 44 · Volume2/Square 18 · ‘듣기’/‘멈추기’ · `aria-pressed` |
| VoiceSettings | apps/youth `/me` | V0 ✅ | ToggleSwitch(켜기) + Segmented(천천히·보통·빠르게) + 미리 듣기 Button |
| VoiceStatus | packages/ui | V1·V2 | 아이콘 18 + 13px 700 글자, 둥글기 pill, 높이 32, 6-2 상태표 |
| MicButton | packages/ui | V1·V2 | 지름 64 원형 · `primary` · Mic 28 · 듣는 중 맥동 고리 · `aria-pressed` · 길게 누르기 없음(탭으로 시작·멈춤) |
| TranscriptReview | apps/youth | V1 | Card + 라벨 ‘받아쓴 글이에요. 고쳐도 돼요’ · Textarea(200자) · ‘다시 말하기’ outline + ‘보내기’ primary |
| VoiceConsentSheet | apps/youth | V1 | 하단 시트 · 녹음 목적 · 보관 0일 · AI 처리 고지 · ‘동의하고 말하기’ / ‘글로 쓸게요’ |
| VoiceGuideSheet | apps/youth | V2 | 하단 시트(최대 높이 70%) · VoiceStatus · 내가 한 말(sub 13px) · 답 자막(ink 15px) · 추천 카드 1~3 · ‘화면에서 고르기’ text 버튼 |
| CrisisSupportCard | apps/youth | V2 | Card 강조(2px `primary`) · 마음을 받는 한 문장 · ‘기관 상담 연결’ primary · ‘상담 전화’ outline · 경고색 쓰지 않음 |
| VoicePolicyCard | apps/console | V0 ✅ | Card · KVRow ×4(음성 원본 보관 · 받아쓴 글 · 동의 · 외부 전송) |
| KioskVoiceButton | apps/console `/kiosk/qr` | V0 | 높이 56 outline · Volume2 · ‘음성 안내’ · 탭할 때만 한 번 읽음 |

### 6-4. 청년 앱 배치

| 화면 | V0 음성으로 듣기 | V1 음성 소감 | V2 음성 길잡이 |
| --- | --- | --- | --- |
| 첫 화면 `/` | — | — | 오늘의 방식 아래 ‘말로 찾아보기’ Chip → VoiceGuideSheet |
| 오늘의 할 일 `/today` | 상단 ‘오늘의 할 일 듣기’ ✅ | — | 같은 시트 진입 |
| 현장 미리보기 `/event` | 원문 블록 위 ‘미리보기 듣기’ ✅ | — | — |
| QR 인증 `/checkin` | 실패 안내 카드 안 ‘듣기’ | — | — |
| 어땠나요? `/checkin/done` | 질문 옆 ‘질문 듣기’ ✅ | 소감 입력란 오른쪽 MicButton(작은 44) → TranscriptReview | — |
| 내 정보 `/me` | ‘음성으로 듣기’ 설정 묶음 ✅ | ‘음성 소감 동의’ 항목 | — |

### 6-5. 기관 콘솔 배치

사이드바에 **‘음성 지원’**(아이콘 AudioLines) 메뉴를 ‘AI 에이전트’ 아래에 추가합니다(10번째 메뉴).

| 화면 | 경로 | 내용 | 데이터 |
| --- | --- | --- | --- |
| 음성 지원 | `/voice` | ① 단계 카드 V0·V1·V2(켜짐·준비 중) ② VoicePolicyCard ③ KPI 자리: 음성 소감 수 · 음성 길잡이 대화 수 · 말 끝 → 첫 소리 p50/p95 · 화면 전환율 · 사람 연결 수(5명 미만 ‘—’) ④ 위기 연결 설정(기관 상담 링크 · 안내 번호, 변경은 L3 제안) ⑤ 동의 문구 미리보기 + 듣기 | V0: 서버 데이터 없음 → 빈 상태 ‘V1부터 모여요’ · V1~: 집계 뷰(개인 식별 없음) |
| 현장 QR 화면 | `/kiosk/qr` | 하단 KioskVoiceButton → “휴대폰의 YOUP 앱으로 이 QR을 비춰 주세요” 한 번 읽음 | 브라우저 TTS (서버 없음) |
| AI 에이전트 | `/agents` | (V2) 에이전트 목록에 ‘음성 길잡이’ 행 · 권한 L0(읽기 도구만) | `agents` |
| 현황 | `/` | (V2) KpiTile ‘음성으로 찾은 활동’ 1개 추가 | 집계 뷰 |

### 6-6. 시안 반영 상태
- 청년 앱 V0(듣기 버튼 · 음성 설정)와 콘솔 V0(`/voice` · 키오스크 음성 안내)는 구현이 먼저 들어갔습니다. 시안 캔버스에 아트보드 ‘Voice-Listen’, ‘Voice-Settings’, ‘Console-Voice’, ‘Kiosk-Voice’를 추가해야 합니다.
- V1·V2 화면은 구현 전에 시안을 먼저 그립니다.

## 7. 시안 변경 절차

1. 바꿀 화면을 시안 캔버스에서 먼저 고칩니다 (디자인 담당 또는 Claude에게 요청).
2. 바뀐 아트보드 링크를 PR 설명에 붙입니다.
3. 토큰이 바뀌면 `packages/ui/src/tokens`를 먼저 고치는 PR을 따로 냅니다.
4. 리뷰어는 시안과 구현 화면을 나란히 놓고 확인합니다 (Playwright 스크린샷 첨부).
