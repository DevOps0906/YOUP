# @youp/ui

청년 앱(`apps/youth`)·기관 콘솔(`apps/console`)이 함께 쓰는 디자인 토큰과 컴포넌트.
정본: `docs/design/UI_디자인_명세.md` 1장(토큰)·2장(컴포넌트). **여기 없는 색·크기를 화면에서 새로 만들지 않는다.**

## 설치 · 연결

빌드 단계 없음(TS 소스를 앱이 `transpilePackages`로 컴파일).

```css
/* apps/*/src/app/globals.css */
@import 'tailwindcss';
@import '@youp/ui/styles.css';
@source '../../../../packages/ui/src';
```

- 테마: 기본은 청년 앱(청록). 콘솔은 `<html data-theme="console">` → `primary`·`primary-soft`·화면 바탕이 파랑 계열로 바뀐다.
- `body`에 Pretendard 글꼴 · `ink` 글자색 · 테마 바탕색 · `word-break: keep-all`이 기본 적용된다. `h1~h3` 자간 −0.03em.
- 포커스: `:focus-visible`에 2px `primary` 외곽선. `outline-none`으로 지우지 않는다.
- 그림자 유틸리티(`shadow-*`, `inset-shadow-*`, `drop-shadow-*` 테마 값)는 제거했다. 면 구분은 1px `line` 테두리와 바탕색으로만.

## 토큰 → Tailwind 클래스

### 색 (`bg-*` · `text-*` · `border-*` · `ring-*` · `fill-*` · `stroke-*` 모두 사용 가능)

CSS 변수는 `--yp-<토큰>`(예: `var(--yp-ink)`), Tailwind는 `--color-<토큰>`.

| 토큰 | 값 | 클래스 예 | 쓰는 곳 |
| --- | --- | --- | --- |
| ink | #1B2435 | `text-ink` | 본문·제목 |
| sub | #4F5868 | `text-sub` | 보조 글자·라벨 |
| muted | #68717F | `text-muted` | 캡션·비활성 아이콘 |
| line | #D9DEE7 | `border-line` | 테두리 |
| divider | #EEF0F3 | `border-divider` · `bg-divider` | 목록 안 구분선 |
| bg-app | #F6F7FA | `bg-bg-app` | 앱 화면 바탕 |
| bg-console | #F4F6FA | `bg-bg-console` | 콘솔 화면 바탕 |
| surface | #FFFFFF | `bg-surface` · `text-surface`(진한 바탕 위 흰 글자) | 카드·시트 |
| navy | #13254A | `bg-navy` | 강조 블록·콘솔 사이드바 |
| navy-2 | #244380 | `bg-navy-2` | 사이드바 선택 항목 |
| navy-sub | #C9D4EA | `text-navy-sub` | 남색 위 보조 글자 |
| app-primary | #09796D | `bg-app-primary` · `text-app-primary` | 앱 주요색(테마 무관 고정) |
| app-primary-soft | #E2F2EF | `bg-app-primary-soft` | 앱 선택 배경·민트 |
| console-primary | #1F5BD8 | `bg-console-primary` · `text-console-primary` | 콘솔 주요색(테마 무관 고정) |
| console-primary-soft | #EAF0FA | `bg-console-primary-soft` | L1 태그·AI 제안·선택 행 |
| **primary** | 앱 #09796D / 콘솔 #1F5BD8 | `bg-primary` · `text-primary` · `border-primary` | 테마 주요색(컴포넌트는 이것을 쓴다) |
| **primary-soft** | 앱 #E2F2EF / 콘솔 #EAF0FA | `bg-primary-soft` | 테마 연한 주요색 |
| chart-1 | #1F5BD8 (= console-primary) | `fill-chart-1` · `bg-chart-1` | 차트 1계열 |
| chart-2 | #A9C3EE | `fill-chart-2` | 차트 2계열 |
| chart-3 | #C4CAD4 | `fill-chart-3` | 차트 3계열 |
| warn | #8A4B00 | `text-warn` | 보너스·소멸 예정·L2 |
| warn-soft | #FDEBD0 | `bg-warn-soft` | 보너스·L2 바탕 |
| danger | #B42318 | `text-danger` | L3 |
| danger-soft | #FDECEA | `bg-danger-soft` | L3 바탕 |
| kakao / kakao-ink | #FEE500 / #191919 | `bg-kakao text-kakao-ink` | 카카오 버튼 |
| naver | #03A94D | `bg-naver text-surface` | 네이버 버튼 |
| apple | #111111 | `bg-apple text-surface` | Apple 버튼 |

> 바탕 토큰은 이름에 `bg-`가 들어 있어 클래스가 `bg-bg-app`처럼 겹친다(오타 아님).

### 글자 크기 (`text-*`, 줄간격·자간 포함 / 굵기는 `font-medium`(500)·`font-bold`(700)·`font-extrabold`(800)로 따로)

| 클래스 | 크기 / 줄간격 / 자간 | 명세 이름 |
| --- | --- | --- |
| `text-display` | 26 / 1.35 / −0.035em | 앱 display |
| `text-title-lg` | 32 / 1.35 / −0.03em | 콘솔 페이지 제목(≥1200) |
| `text-title-md` | 26 / 1.35 / −0.03em | 콘솔 페이지 제목(768~1199) |
| `text-title` | 22 / 1.35 / −0.03em | 앱 화면 제목 h1 · 콘솔 제목(≤767) |
| `text-question` | 24 / 1.45 / −0.03em | MBTI 문항 |
| `text-hero` | 32 / 1.2 / −0.03em | hero-number(작게) |
| `text-hero-lg` | 40 / 1.2 / −0.03em | hero-number(크게) |
| `text-kpi` | 32 / 1.2 / −0.03em | 콘솔 KPI 숫자 |
| `text-section` | 17 / 1.4 | 콘솔 카드 제목 · 앱 card-title(크게) |
| `text-card-title` | 15 / 1.4 | 앱 card-title(작게) |
| `text-body-lg` | 16 / 1.6 | 콘솔 본문(≥768) |
| `text-body` | 15 / 1.6 | 앱 본문 · 콘솔 본문(≤767) · 버튼 |
| `text-chip` | 14 / 1.4 | 칩 |
| `text-table` | 13.5 / 1.5 | 표 본문 · KPI 라벨 |
| `text-label` | 13 / 1.5 | 섹션 라벨 · KVRow · Notice |
| `text-table-head` | 12.5 / 1.5 | 표 헤더 |
| `text-caption` | 12.5 / 1.6 | 캡션·각주 |
| `text-tag` | 12 / 1.4 | 태그 |
| `text-tab` | 11 / 1.3 | 하단 탭 글자 |

자간만: `tracking-title`(−0.03em). 콘솔 제목 반응형 예: `text-title tablet:text-title-md desktop:text-title-lg font-extrabold`.

### 둥글기 (`rounded-*`)

| 클래스 | 값 | 쓰는 곳 |
| --- | --- | --- |
| `rounded-pill` | 20px | 칩 |
| `rounded-card` | 16px | 카드·섹션 |
| `rounded-hero` | 20px | 잔액·결과 블록, QR 틀 |
| `rounded-button-app` | 12px | 앱 버튼·입력 |
| `rounded-button-console` | 10px | 콘솔 버튼·세그먼트 |
| `rounded-tag` | 10px | 태그 |
| `rounded-calendar-cell` | 10px | 캘린더 칸 |
| `rounded-notice` | 12px | 안내 상자 |

### 반응형 · 폭

| 클래스 | 값 | 비고 |
| --- | --- | --- |
| `tablet:` | ≥768px | Tailwind 기본 `md:`와 같음 |
| `desktop:` | ≥1200px | 명세 데스크톱 구간(기본 `xl:` 1280과 다름) |
| `max-w-app` | 480px | 청년 앱 태블릿 가운데 최대 폭 |

### 자주 쓰는 명세 수치 → 기본 간격 클래스 (Tailwind v4 4px 배수)

| 수치 | 클래스 | 쓰는 곳 |
| --- | --- | --- |
| 44px | `h-11` · `size-11` · `min-w-11` | 터치 최소, 콘솔 버튼, TopBar |
| 50px | `h-12.5` | 앱 버튼 |
| 68px | `h-17` | 하단 탭 |
| 76px | `w-19` | KVRow 라벨 |
| 앱 카드 안쪽 14×16 | `py-3.5 px-4` | |
| 콘솔 카드 안쪽 18×20 | `py-4.5 px-5` | |
| 콘솔 본문 여백 28×32 | `py-7 px-8` | |
| 콘솔 그리드 간격 14 | `gap-3.5` | |
| 화면 좌우 여백(앱) 20 | `px-5` | |

## 유틸리티

| export | 설명 |
| --- | --- |
| `cx(...values)` | 참인 클래스 문자열만 공백으로 잇는다(충돌 병합은 하지 않음 → 같은 속성 클래스를 겹쳐 넣지 말 것) |
| `formatNumber(value)` | number면 `ko-KR` 천 단위 쉼표, string은 그대로. **표시 전용**(포인트 계산 금지) |
| `buttonClassName({variant,size,block,disabled,className})` | Next `<Link>` 등에 버튼 모양을 입힐 때 |

## 컴포넌트

`'use client'` 표시: Button · Chip · TopBar · Calendar · Segmented · ToggleSwitch · ErrorState. 나머지는 서버/클라이언트 어디서나(MicButton처럼 핸들러를 받는 컴포넌트는 클라이언트 컴포넌트 안에서 쓴다).

### Button
| prop | 타입 | 기본 |
| --- | --- | --- |
| `variant` | `'primary' \| 'outline' \| 'text' \| 'navy' \| 'kakao' \| 'naver' \| 'apple'` | `'primary'` |
| `size` | `'app'`(높이 50·둥글기 12) \| `'console'`(높이 44·둥글기 10, 앱 보조 버튼에도 사용) | `'app'` |
| `block` | 가로 꽉 채우기 | `false` |
| `icon` | 글자 앞 아이콘 | — |
| `href` | 있으면 `<a>`, 없으면 `<button type="button">` | — |
| `disabled` | `<button disabled>` / 링크는 `aria-disabled` + href 제거 | — |
나머지 button/a 속성 전달. 글자 15px 700, 줄바꿈 없음.
```tsx
<Button block onClick={apply}>신청하기</Button>
<Button variant="kakao" block>카카오로 시작하기</Button>
<Button href="/event?id=42" variant="outline" size="console">자세히</Button>
```

### Chip
`on: boolean`(→ `aria-pressed`, 필수) + button 속성. 높이 40(누르는 영역 44), pill, 14px 700. on=주요색 채움, off=흰 바탕 1.5px `line` 테두리.
```tsx
<Chip on={picked.has('전시')} onClick={() => toggle('전시')}>전시</Chip>
```

### Tag
`tone?: 'mint' | 'white' | 'warn' | 'navy' | 'blue' | 'danger' | 'neutral'`(기본 `neutral`). 12px 700, 여백 4×9, 둥글기 10.
단계 태그 권장: 0 `white` · 1 `mint` · 2 `warn` · 3 `navy`. 콘솔 L 등급: L1 `blue` · L2 `warn` · L3 `danger`.
```tsx
<Tag tone="mint">1단계</Tag>
```

### Card
| prop | 타입 | 기본 |
| --- | --- | --- |
| `variant` | `'default'`(1px line) \| `'emphasis'`(2px primary) \| `'dashed'`(1px 점선) | `'default'` |
| `padding` | `'app'`(14×16) \| `'console'`(18×20) \| `'none'` | `'app'` |
| `as` | `'div' \| 'section' \| 'article' \| 'li'` | `'div'` |
흰 바탕, 둥글기 16. 강조(emphasis)는 화면에서 1순위 1개만.

### TopBar
`title?`, `onBack?`(우선) 또는 `backHref?`, `backLabel?`(기본 `'뒤로'`), `right?`(아이콘 버튼은 `aria-label` 필수), `titleAs?: 'h1'|'h2'|'div'`(기본 h1). 높이 44, 뒤로 버튼 44×44, 제목 17px 800 말줄임.
```tsx
<TopBar title="포인트" onBack={() => router.back()} right={<a href="/settings" aria-label="설정" className="inline-flex size-11 items-center justify-center"><Settings size={22} aria-hidden="true" /></a>} />
```

### ProgressBar
`value: number`, `max?: number`(기본 100), `label: string`(필수, 접근성 이름), `valueText?: string`. 높이 6, `role="progressbar"`.
```tsx
<ProgressBar value={5} max={12} label="성향 테스트 진행" valueText="12문항 중 5번째" />
```

### Notice
`tone?: 'mint' | 'warn' | 'neutral' | 'ai'`(기본 `neutral`), `title?`, `icon?`, `children`, div 속성(예: `role="status"`). 둥글기 12, 13px. `ai`는 제목 기본값 ‘AI 제안’ + Info 아이콘.
```tsx
<Notice tone="warn" title="소멸 예정">12월 31일에 300P가 사라져요.</Notice>
```

### Hero
`label?`, `value?: number | string`(number는 쉼표 표시), `unit?`(예 `'P'`), `caption?`, `large?`(40px, 기본 32px), `as?: 'section'|'div'`, `children?`. 남색 바탕, 보조 글자 `navy-sub`, 숫자 줄바꿈 없음.
```tsx
<Hero label="사용 가능 포인트" value={balance} unit="P" caption="적립 확인 중 1건" />
```

### KVList · KVRow
`KVList`는 `<dl>`. `KVRow`: `label`, `value`, `nowrap?`(숫자·시간). 라벨 76px 고정, 13px, 위 구분선(`divider`). **KVRow는 KVList 안에만.**
```tsx
<KVList><KVRow label="일시" value="12월 14일(토) 14:00" nowrap /><KVRow label="장소" value={place} /></KVList>
```

### LedgerRow
`date: string`(표시용 `'12.07'`), `title`, `description?`, `amount: number`(DB 값 그대로, 양수=적립·음수=차감), `unit?`(기본 `'P'`), `pending?`, `pendingLabel?`(기본 `'예정'`), `as?: 'li'|'div'`(기본 li → `<ul>`로 감쌀 것). 적립 `+1,200P` 주요색 · 차감 `−500P` ink · 예정 sub.
```tsx
<ul>{rows.map((r) => <LedgerRow key={r.id} date={r.date} title={r.title} amount={r.amount} pending={r.status === 'held'} />)}</ul>
```

### Calendar
| prop | 타입 |
| --- | --- |
| `month` | `'YYYY-MM'`(형식이 틀리면 아무것도 그리지 않음) |
| `marks?` | `{ date: 'YYYY-MM-DD', kind: 'attended' \| 'applied' }[]`(같은 날은 attended 우선) |
| `today?` · `selected?` | `'YYYY-MM-DD'` |
| `onSelect?` | `(date) => void` — 있으면 칸이 버튼(`aria-pressed`) |
| `onPrevMonth?` · `onNextMonth?` | 있으면 머리글에 ‹ › 버튼(44×44) |
| `title?` | 머리글 대체(기본 `'2026년 12월'`) |
7열(일~토), 칸 높이 36, 간격 4. 참여=민트 바탕+점, 신청=점선 테두리, 오늘=주요색 테두리(참여한 오늘은 주요색 채움), 선택=남색 링. 오늘은 `aria-current="date"`.
```tsx
<Calendar month="2026-12" marks={marks} today="2026-12-07" selected={sel} onSelect={setSel} onPrevMonth={prev} onNextMonth={next} />
```

### Segmented
`options: { value, label, disabled? }[]`, `value`, `onChange(value)`, `label: string`(그룹 이름, 필수), `block?`. 제네릭(`value` 문자열 유니온 추론). 버튼마다 `aria-pressed`, 높이 40, 둥글기 10, 선택=남색 채움.
```tsx
<Segmented label="기간" value={range} onChange={setRange} options={[{ value: 'week', label: '주' }, { value: 'month', label: '월' }]} />
```

### ToggleSwitch
`checked`, `onChange(checked)`, `label?`(→ `aria-label`; 보이는 라벨이 있으면 `aria-labelledby` 전달), `disabled?`. 48×28, `role="switch"` + `aria-checked`, 누르는 영역 투명 확장(64×44). on=주요색, off=`muted`.

### KpiTile
`label`, `value: number | string`, `unit?`, `caption?`, `live?`(파란 태그 배지), `liveLabel?`(기본 `'실시간'`; 예 `'방금 +1'`). 라벨 13.5 / 숫자 32 / 설명 12.5. 콘솔 카드 여백.

### DataTable
| prop | 타입 |
| --- | --- |
| `columns` | `{ key, header, cell: (row, i) => ReactNode, numeric?, align?, headerClassName?, className? }[]` |
| `rows` | `T[]` |
| `getRowKey` | `(row, i) => string` |
| `caption` | `string`(필수, 화면엔 숨김·스크롤 영역 이름) |
| `selectedKey?` | 선택 행 → `bg-console-primary-soft` |
| `emptyText?` | 행 0개 문구(기본 ‘표시할 항목이 없어요.’) |
최소폭 680 가로 스크롤(키보드 포커스 가능 영역), 헤더 12.5px 700, 본문 13.5px. `numeric` 열은 오른쪽 정렬·줄바꿈 없음.
```tsx
<DataTable caption="포인트 원장" rows={rows} getRowKey={(r) => r.id}
  columns={[{ key: 'user', header: '청년', cell: (r) => r.userCode }, { key: 'amt', header: '포인트', numeric: true, cell: (r) => formatNumber(r.amount) }]} />
```

### EmptyState · ErrorState
- `EmptyState`: `title`(한 문장), `description?`, `icon?`, `action?`(다음 행동 버튼).
- `ErrorState`: `title?`(기본 ‘불러오지 못했어요.’), `description?`, `onRetry?`(있으면 ‘다시 시도’ outline 버튼), `retryLabel?`, `size?`(버튼 크기). `role="alert"`.
```tsx
<EmptyState title="첫 기록은 QR 인증 후 생겨요" action={<Button href="/explore">행사 둘러보기</Button>} />
```

### Spinner · Skeleton
- `Spinner`: `label?`(기본 ‘불러오는 중’), `role="status"`. 크기 20.
- `Skeleton`: `shape?: 'line'(높이 16) | 'card'(높이 96, 둥글기 16) | 'circle'(40)`, `className`(크기 조정). 장식(`aria-hidden`)이므로 감싸는 영역에 `aria-busy` 또는 `Spinner`를 함께 둔다. 애니메이션은 `prefers-reduced-motion`에서 멈춘다.

## 음성 지원 ([UI 명세 6장](../../docs/design/UI_디자인_명세.md#6-음성-지원-디자인-명세-13--결정-0007))

원칙(6-1): 자동 재생 없음(버튼을 눌러야 시작) · 상태는 아이콘+글자+`aria-live`로 함께 · 소리로만 결정 금지(인증·적립·신청·보내기는 화면 버튼) · 마이크 화면에 “말한 소리는 글로 바꾼 뒤 바로 지워요” 고정 문구.
움직임 클래스 `animate-voice-pulse`(고리 1.2초 맥동) · `animate-voice-dot`(점 깜빡임)은 `tokens.css`에 정의되어 있고, `prefers-reduced-motion: reduce`이면 애니메이션 없이 숨겨진다(글자만 남음).

### VoiceStatus
`state: 'idle' | 'speaking' | 'listening' | 'thinking' | 'retry' | 'handoff'`(필수), `label?`(기본 글자 대체), `className?`. 아이콘 18 + 13px 700, pill, 높이 32, `role="status"` + `aria-live="polite"`.

| state | 아이콘 | 기본 글자 | 색 | 움직임 |
| --- | --- | --- | --- | --- |
| `idle` | Volume2 | 듣기 | `surface` 바탕 · `line` 테두리 · `ink` | — |
| `speaking` | Square | 읽는 중 | `primary-soft` 바탕 · `primary` | — |
| `listening` | Mic | 듣고 있어요 | `primary` 바탕 · `surface` | 바깥 고리 맥동 |
| `thinking` | Loader | 찾고 있어요 | `bg-app` 바탕 · `sub` | 점 3개 순서대로 |
| `retry` | MicOff | 잘 못 들었어요 | `warn-soft` 바탕 · `warn` | — |
| `handoff` | HeartHandshake | 함께 이야기할 사람 | `surface` · 2px `primary` 테두리 · `ink` | — |
```tsx
<VoiceStatus state={recording ? 'listening' : 'idle'} label={recording ? undefined : '말하기'} />
```

### MicButton
| prop | 타입 | 기본 |
| --- | --- | --- |
| `pressed` | `boolean`(→ `aria-pressed`, 필수) | — |
| `onToggle` | `() => void`(탭으로 시작·멈춤, 길게 누르기 없음, 필수) | — |
| `size` | `'lg'`(지름 64·아이콘 28) \| `'sm'`(지름 44·아이콘 20, 소감 입력란 옆) | `'lg'` |
| `disabled` | `boolean` | `false` |
| `label` | `aria-label` | `pressed ? '말하기 멈추기' : '말하기'` |
원형 `bg-primary text-surface`, pressed면 맥동 고리(움직임 줄이기면 없음). 상태 글자는 옆에 `VoiceStatus`를 함께 둔다.
```tsx
<div className="flex items-center gap-3">
  <MicButton size="sm" pressed={recording} onToggle={() => (recording ? stop() : start())} />
  <VoiceStatus state={recording ? 'listening' : 'idle'} label={recording ? undefined : '말하기'} />
</div>
<p className="text-caption text-sub">말한 소리는 글로 바꾼 뒤 바로 지워요</p>
```

### useSpeech (`'use client'`)
브라우저 `speechSynthesis`로 화면 글을 읽는다(서버 전송·녹음 없음). 화면 전체에서 **한 번에 하나만** 읽고(다른 곳에서 `speak`하면 앞의 것은 멈춤), 컴포넌트가 사라지거나 `pagehide`가 오면 멈춘다. 자동 재생 금지 — `speak`는 사용자가 누른 뒤에만 부른다.

| 옵션 | 타입 | 기본 |
| --- | --- | --- |
| `rate` | `number`(말 빠르기) | `0.95`(`DEFAULT_SPEECH_RATE`) — ‘천천히’ 0.85 |
| `enabled` | `boolean`(false면 `speak` 무시, 읽는 중이면 멈춤) | `true` |
| `transform` | `(text) => string[]`(화면 글 → 읽을 문장 배열) | `defaultSpeechTransform`(`.?!` 뒤에서 나누기만) |

반환: `{ supported, enabled, speaking, speak(text), stop() }`. `supported`는 서버 렌더·미지원 브라우저에서 `false`.
ko-KR 음성을 우선 고르고, 문장을 큐에 모두 넣어 첫 문장을 바로 읽는다.

> **반드시 `transform`에 `@youp/core`의 변환을 넘긴다**(AGENTS 4장: 읽는 문장은 `toSpeechText`). ui는 `@youp/core`에 의존하지 않으므로 기본값은 문장 나누기만 한다. 설정 저장(localStorage)은 앱 책임.

```ts
// 앱 공용 파일 1개에 둔다(렌더마다 새 함수를 만들지 않게 모듈 상수로)
import { splitForSpeech, toSpeechText } from '@youp/core';
export const speechTransform = (t: string) => splitForSpeech(toSpeechText(t));
```

### ListenButton (`'use client'`)
| prop | 타입 | 기본 |
| --- | --- | --- |
| `text` | `string \| (() => string)`(화면 글 그대로, 함수면 누를 때 만든다) | — |
| `label` | 대기 글자 | `'듣기'` |
| `size` | `'md'`(높이 44, 15px) \| `'lg'`(높이 56, 16px, 키오스크) | `'md'` |
| `variant` | `'outline'` \| `'text'`(글자 버튼, 좁은 자리) | `'outline'` |
| `rate` · `enabled` · `transform` | `useSpeech` 옵션 그대로 전달 | 위 표 |
| `className` | 바깥 `<span>` | — |
대기: `surface`·`line`·`ink`·Volume2·‘듣기’ / 읽는 중: `primary-soft`·`primary`·Square·‘멈추기’ + 옆에 ‘읽는 중’(`aria-live="polite"`). `aria-pressed`. 미지원 브라우저이거나 `enabled=false`면 그리지 않는다.

```tsx
// 청년 앱: 설정의 켜기·빠르기를 넘긴다
const { enabled, rate } = useVoiceSettings();
<ListenButton text={summary} label="미리보기 듣기" enabled={enabled} rate={VOICE_RATES[rate]} transform={speechTransform} />

// 기관 콘솔: 기본값(0.95 · 켜짐)
<ListenButton text={consentText} transform={speechTransform} />
<ListenButton size="lg" label="음성 안내" text="휴대폰의 YOUP 앱으로 이 QR을 비춰 주세요" transform={speechTransform} />
```
