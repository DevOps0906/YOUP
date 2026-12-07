# 작업 표

기준: `docs/YOUP_개발기획서.md` 3-3(단계별로 만들기) · 14장(일정). 명세 1개 = PR 1개.

| 번호 | 내용 | 웨이브 | 근거 | 위험도 | 담당 | 상태 |
|---|---|---|---|---|---|---|
| task-001 | NOMAD 멀티에이전트 설정 적용 · YOUP 맞춤 (AGENTS.md · rules · tasks) | W0 | nomad-agent-os project-template | 낮음 | 팀장 | 완료 |
| task-002 | infra/docker: nomad-docker-module 개조 (db · core 프로파일, Node Dockerfile, DB 테스트 스크립트) | W0 | 기획서 6장 · `infra/docker/README.md` | 높음 | 팀장 | 진행 |
| task-003 | 모노레포 골격 + `packages/{config,core,supabase}` + 앱 3개 껍데기 (typecheck·test·build 11개 통과) | M0 1주 | 기획서 3장 · ADR 0001 | 보통 | 팀장 | 완료 |
| task-004 | `packages/db` 패키지화 (`types.gen.ts`는 Supabase CLI 도입 시) | M0 1주 | 기획서 7장 | 보통 | 팀장 | 진행 |
| task-005 | `packages/ui` 시안 토큰(Tailwind v4 `@theme`) + MVP 컴포넌트 — 레인 A | M0 1주 | UI 명세 1·2장 · ADR 0006 | 낮음 | 하위 에이전트 | 완료 |
| task-006 | `apps/youth` MVP 화면 (홈 · 오늘의 할 일 · 미리보기 · QR · 출석 · 포인트) — 레인 B (task-005 후) | M0~M1 | 기획서 4-1 · ADR 0003 | 보통 | 하위 에이전트 | 완료 |
| task-007 | `apps/api` MVP 엔드포인트 (추천 규칙 · 미리보기 · 체크인 HMAC · 키오스크 · 출석 · 포인트 · 관리자) — 레인 C | M0~M1 | 기획서 8·11장 | 높음 | 하위 에이전트 | 완료 |
| task-008 | CI `ci.yml`: typecheck · test · build --affected + DB 마이그레이션·SQL 테스트 + 비밀값 검사 — 레인 D1 | M0 1주 | 기획서 12장 | 높음 | 하위 에이전트 | 완료 |
| task-012 | `apps/console` MVP 화면 (현황 · 승인함 · 보류 · 현장 QR) — 레인 D2 (task-005 후) | M0~M1 | 명세 07·11 | 보통 | 하위 에이전트 | 완료 |
| task-013 | 통합 검증 + API 보안 리뷰 (높음 작업) | M1 | 기획서 12-2 | 높음 | 팀장 + 리뷰 | 완료 (DB 통합 제외) |
| task-009a | 명세 01 테스트용 mock 소셜 로그인 (청년 4개 제공사 · 운영자 역할 선택, Supabase 호환 JWT 발급) | M0 | `docs/specs/01-auth.md` | 높음 | 하위 에이전트 ×3 | 완료 (DB 연동 확인 전) |
| task-009 | 명세 01 실제 소셜 로그인 (Supabase Auth · 카카오 → 나머지) — mock 교체 | M0~ | `docs/specs/01-auth.md` | 높음 | builder | 대기 (실계정·Supabase 필요) |
| task-010 | `apps/console` 웹 골격 · `packages/{core,supabase}` | M0 2주 | 명세 11 · ADR 0002 | 보통 | builder | 완료 (task-003·012에 흡수) |
| task-020 | 웨이브 C 준비: 공용 파일 선정리(에러 코드·클라이언트 분리·사이드바 경로·시연 시드 분리), PGlite DB 테스트(`pnpm --filter @youp/db test`), ai-worker 패키지 틀, ADR 0008 | M1 | — | 보통 | 팀장 | 완료 |
| task-021 | 레인 DB: 0002 마이그레이션 (ADR 0008 + 7-1 + 보안 2건) + `tests/test_0002.sql` | M1 | ADR 0008 · 기획서 7-1 | 높음 | 하위 에이전트 | 완료 (test_0002 통과) |
| task-022 | 레인 S: 명세 02 첫 화면 완성 · 03 MBTI·생활 설문·상태 체크 · 콘솔 설문 집계 | M3 | 명세 02·03 | 보통 | 하위 에이전트 | 완료 |
| task-023 | 레인 T: 명세 06 이동 비용·신청 · 09 다음 걸음·다이어리 · 콘솔 단계·사다리(읽기 전용) | M3 | 명세 06·09 | 보통 | 하위 에이전트 | 완료 |
| task-024 | 레인 AI: ai-worker(LLM 공급자 추상화 + 키 없을 때 결정적 mock) · 수집·미리보기 초안·RAG 추천·추천 이유 · 콘솔 행사·미션·AI 에이전트 | M2 | 기획서 9장 · 명세 04·05 | 높음 | 하위 에이전트 | 완료 |
| task-025 | 레인 V: 명세 13 V1 음성 소감 (녹음 → `/api/voice/transcribe`, 키 없을 때 mock STT, 음성 미보관) | M3 | 명세 13 · ADR 0007 | 높음 | 하위 에이전트 | 완료 |
| task-026 | 레인 P: 명세 10 쿠폰(교환·PIN 사용) · 12 포인트·예산·리포트·감사 로그 (0002 후) | M3 | 명세 10·12 | 높음 | 하위 에이전트 | 완료 |
| task-027 | 레인 Q: 명세 07 6자리 코드 인증 · 키오스크 기기 인증(`kiosk_devices`) · 보류 확인 요청 (0002 후) | M1 | 명세 07 · ADR 0008 | 높음 | 하위 에이전트 | 완료 |
| task-028 | 보안 리뷰(웨이브 C) 🟡8 반영: 코드 시도 경쟁·음성 크기/길이/가리기·수집 인젝션·0003 권한 회수·익명 태그 HMAC·보조 숨김·CSV·쿠폰 멱등 | M3 | 독립 리뷰 | 높음 | 하위 에이전트 ×6 | 완료 |
| task-029 | 콘솔 현황 실시간: 0004 `pg_notify` 트리거 + api SSE(`/api/admin/live`) + 콘솔 `useLiveChanges`(SSE ↔ Supabase Realtime 전환) | M1 | 명세 11 · ADR 0009 · 기획서 14장 G1 | 높음 | 팀장 | 완료 (메모리 DB에서 체크인 → 콘솔 알림 29ms, Supabase 경로는 미확인) |
| task-017 | 시연용 메모리 DB(`DB_MODE=memory`, PGlite) + 시연 데이터 + API 흐름 점검 스크립트 + 브라우저 E2E 시연 | M1 | 사용자 요청(외부 DB 없이 시연) | 보통 | 팀장 | 완료 (통합 중 실제 버그 1건 수정: mock 로그인 42P08) |
| task-014 | 명세 13 V0 음성으로 듣기 (`toSpeechText` · 브라우저 TTS · 듣기 버튼 · 음성 설정) | M1 | `docs/specs/13-voice.md` · ADR 0007 | 낮음 | 팀장 + 하위 에이전트 | 완료 |
| task-015 | 명세 13 V1 음성 소감 (녹음 → `/api/voice/transcribe` → 확인 후 저장, 음성 미보관) + STT 비교(CER·지연·비용) | M3 | 명세 13 · AI_Voice D14·D31·D32·D43 | 높음 | builder | 대기 (녹음·mock STT는 task-025로 완료, 실제 STT 선택·비교만 남음) |
| task-016 | 명세 13 V2 음성 길잡이 (Cascade · 상태 머신 + LLM 읽기 도구 · 안전 규칙 층 · 지연 예산 · 레드팀) | M2 이후 | 명세 13 · AI_Voice D21·D23·D34·D41·D49 | 높음 | builder | 대기 (ai-worker는 task-024로 완료 → 착수 가능) |
| task-011 | 0002 마이그레이션 (`v_org_holds` · `v_org_ledger_recent` · `org_budgets` · `partners.pin_hash` · `kiosk_devices` · `point_holds.appealed_at`) + 아래 "0002에 넣을 DB 수정" | M1 | 기획서 7-1 · 보안 리뷰 | 높음 | builder | 완료 (task-021 `0002_mvp_rules.sql`에 흡수) |
| task-030 | MVP Must 수용 기준 마무리: 명세 06 캘린더 신청 점선 · 명세 12 ‘승인하고 기관에 제출’(0005 `submit_report`) — mock 데이터 기준 | M1 | 명세 06·12 · 사용자 요청(최소 MVP) | 높음 | 팀장 | 완료 (리뷰 생략 — 사용자 지시, 테스트만) |
| task-031 | 로컬 self-hosted Supabase 연결: 기동·마이그레이션·시연 데이터·api postgres 모드, 실제 적용 버그 3건(roles.sql · 0004 · 0006) | M1 | 사용자 요청 · 기획서 6장 | 높음 | 팀장 | 완료 (리뷰 생략 — 사용자 지시) |
| task-032 | 콘솔 ‘유저 관리’ GNB 메뉴: 운영자 역할별 명단 + 청년 익명 명단(`GET /api/admin/users`) | M3 | 사용자 요청 · 명세 11 | 보통 | 팀장 | 완료 |

상태: 대기 / 진행 / 완료 / 보류 · 위험도 → 워커 model: 낮음 haiku · 보통 sonnet · 높음 opus

## 발견한 문제 (범위 밖 — 다음 작업 후보)
| 날짜 | 위치 | 내용 | 제안 |
|---|---|---|---|
| 2026-12-07 | 통합 | 명세 02 수용 기준 2: `profiles.today_mode`가 추천 단계 제한에 아직 반영 안 됨 | ✅ 해결: `services/recommend.ts`가 today_mode로 단계 상한 (웨이브 C) |
| 2026-12-07 | 통합 | 설문 완료 시 하루 상한이면 요청 전체 취소된다는 보고(레인 S) — 0002 `try_award_points`로 해결됐는지 확인 필요 | 0002 규칙 2(상한이어도 설문 기록은 남고 적립만 0)로 처리. 상한 시나리오 테스트는 아직 없음 → 추가 |
| 2026-12-07 | 문서 | 관심·오늘의 방식을 Supabase 직접 갱신 → `PATCH /api/profile`로 변경, 음성 `/api/voice/transcribe` 계약 | 기획서 8장 API 표 · UI 명세 데이터 연결 표 갱신 |
| 2026-12-07 | 운영 | 음성 업로드 분당 제한이 서버 1대 메모리 기준 | 다중 인스턴스 전 공유 저장소(Redis 등)로 |
| 2026-12-07 | 보안 | `KIOSK_DEVICE_KEYS` 임시 허용이 운영에서도 켜짐(레인 Q) | ✅ 해결: 운영에서는 env 키 무시, `kiosk_devices`만 (웨이브 C) |
| 2026-12-07 | 운영 | 6자리 코드 시도 제한(10분 5회)이 프로세스 메모리 기준 | 다중 인스턴스 전 DB·Redis로 |
| 2026-12-07 | 화면 | 참여 0P면 상한 안내가 뜸 — 보상 0P 행사가 생기면 오해 | 응답에 상한 여부 필드(`capped`) 추가 검토 |
| 2026-12-07 | 시안 | 오늘의 방식 4개 문구(`features/home/homeOptions.ts`)는 자리 문구 | 시안 확인 후 교체 |
| 2026-12-07 | 기획서 7장 | "테이블 40 · 함수 16"과 `0001_init.sql` 실제 수(테이블 39 · 함수 18, 트리거 함수 포함)가 다름 | 기준 정리 후 문구 수정 |
| 2026-12-07 | 실시간 | Supabase Realtime 경로(`NEXT_PUBLIC_LIVE_SOURCE=supabase`)는 코드만 있고 미확인. `point_holds`는 운영자 RLS가 없어 Realtime으로는 보류 수가 30초 새로 고침으로만 반영 | Supabase 도입 시 확인, 필요하면 보류 집계를 `org_live_counters` 지표로 |
| 2026-12-07 | 화면 | 콘솔 현황 실시간 반영을 브라우저로 직접 보지 못함(확장 미연결) — api 흐름 점검으로만 확인 | 다음 화면 작업 때 ‘방금 +N’ 배지·“실시간으로 반영돼요” 문구 확인 |
| 2026-12-07 | 기획서 6장 | 운영은 self-hosted Supabase 컨테이너 기준, `infra/docker`는 개발용 db만 포함 | M0에서 Supabase 자체 호스팅 compose 추가 여부 결정 |

## 0002에 넣을 DB 수정 — ✅ 모두 `0002_mvp_rules.sql`에 반영 (결정 필요 4건은 ADR 0008 임시 채택, 기관 협의 후 바뀌면 새 마이그레이션)
| 심각도 | 위치 | 내용 |
|---|---|---|
| 🟡 | `v_org_stage_checkins` | `k_anon(count(*))` → 사람 수 5명 미만이면 null (`count(distinct user_id)` 기준) |
| 🟡 | `decide_hold()` | 기관 소속만 확인 → admin·manager 역할 조건 추가 (`decide_proposal`과 통일) |
| 결정 필요 | `award_points()` 등 | 하루 상한·이벤트 미개방 등이 모두 P0001 → 전용 errcode 분리 |
| 결정 필요 | `do_checkin()` | 하루 상한 도달 시 인증 전체 롤백 → 인증·출석은 남기고 적립만 0 |
| 결정 필요 | `stamp_attendance()` | 명세 07 수용 기준 4(보류여도 출석은 남음)와 불일치 → `status in ('ok','held')` |
| 결정 필요 | 명세 07 | 위치 거부 시 현장 6자리 코드 인증 경로(계약·API·DB) |

## 결정 (다음 작업이 그대로 따라야 할 것만, 20줄 이내 유지)
- 컨테이너 정본은 `infra/docker/compose.yml`(nomad-docker-module 0.1.0 개조). STT·OCR·TEI·ClamAV 프로파일은 쓰지 않는다.
- 임베딩은 OpenAI 1536차원 유지(모듈의 bge-m3 1024차원은 쓰지 않음).
- 버전: pnpm 12.26 · TypeScript 7.0 · Next.js 16.5 · React 19.3 · Tailwind 4.3 · zod 4.6 (기획서의 pnpm 11에서 상향).
- 내부 패키지는 TS 소스를 그대로 export, 앱이 `transpilePackages`로 컴파일(빌드 단계 없음).
- MVP API는 `pg`로 DB 함수를 직접 호출(서버 전용). 운영자 함수는 트랜잭션에서 `request.jwt.claim.sub`를 설정해 `auth.uid()`를 맞춘다.
- MVP 동안 앱 읽기도 api 경유(기획서 6-1의 RLS 직접 읽기는 Supabase 도입 후 전환). 키오스크 인증은 `kiosk_devices`(0002)가 정본, `KIOSK_DEVICE_KEYS` 환경 변수는 비운영에서만 허용.
- 개발 우회 인증: `AUTH_DEV_BYPASS=1` + 비운영 환경에서만 `x-dev-user` 헤더.
- 외부 DB 없이 시연할 때는 `DB_MODE=memory`(PGlite에 같은 마이그레이션 적용, 운영 금지). 실제 DB 연결 전 통합 확인도 이 모드로 한다.
- 콘솔 실시간은 `useLiveChanges` 하나로: 기본 api SSE(`/api/admin/live`), Supabase 도입 후 `NEXT_PUBLIC_LIVE_SOURCE=supabase`. 알림은 "바뀜"만 전하고 숫자는 api로 다시 읽는다(ADR 0009).
- DB 함수 동작 4건(코드 인증 · 상한 시 기록 유지 · 보류여도 출석 · 오류 코드 P0001~P0011)은 ADR 0008을 따른다.
- 소셜 로그인은 실계정 연결 전까지 mock(`AUTH_MOCK=1` + 비운영에서만). mock도 Supabase와 같은 형식의 JWT(HS256, aud/role=authenticated)를 발급해 api 검증 경로는 하나로 유지한다.
