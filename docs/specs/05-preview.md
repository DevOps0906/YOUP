# 05. 현장 미리보기

| 항목 | 내용 |
| --- | --- |
| 목표 | 가기 전에 궁금한 4가지(입장·시간·인원·말할 일)를 원문 근거와 함께 보여 준다. 원문 값은 바꾸지 않는다. |
| 일정 | 3~4주(수동 입력) · 5~6주(AI 초안) |
| 작업 위치 | `apps/youth/src/app/event` · `apps/youth/src/features/preview` · `workers/ai/src/jobs/{collect,preview}.ts` · `apps/console/src/features/events` |

## 시안 화면
- [현장 미리보기](https://claude.ai/artifact/PgB6FNTymF51QxACWKJBdB#artboard-Detail) — `/event?id=`
- [콘솔 · 행사·미션](https://claude.ai/artifact/82yyUMYhPciBp3Stzxunvt#artboard-Events) — `/events`

## 수용 기준
1. **청년** · 미리보기를 열면 → ‘원문 그대로’(일시·장소·비용)와 ‘AI 요약’ 4문항이 구분되어 보인다
2. **청년** · 요약 문장 옆 ‘근거’를 누르면 → 원문의 해당 문장과 출처 링크가 열린다
3. **운영자** · 승인 대기 행사의 미리보기를 고치면 → `event_previews.status='edited'`가 되고 수정률 지표에 반영된다
4. **수집 에이전트** · 같은 공지를 다시 수집하면 → `content_hash`가 같아 저장하지 않는다

## API
- `GET /api/events/:id/preview`
- 콘솔: Supabase 직접 `event_previews` 수정 (기관 RLS)
- 게시는 `agent_proposals(kind='event_publish')` → 승인

## DB
- `event_sources` (원문, 중복 제거)
- `events`, `event_previews` (근거 jsonb)
- `feedback.comment` (소감 2건)

## 예외 · 빈 상태 · 주의
- 근거 없는 문장은 저장 거부 (스키마 검증)
- 행사 마감 후 미리보기 숨김
- 소감은 이름 없이, 200자 이하만

## 시안 → 구현 메모
- 현장 미리보기: 원문 블록은 수정 불가 표시. 동적 경로 대신 `?id=` (정적 빌드)
- 행사·미션: 원문 값은 읽기 전용. 미리보기 수정 시 `status='edited'`

## 테스트
- 단위: 추출 JSON 스키마 검증
- 골든 셋: 공지 30건 → 4문항 정확도 90% 이상
- E2E: 원문 블록에 편집 컨트롤 없음

## 완료 기준
- [ ] 위 수용 기준 전부 통과 (E2E 또는 SQL 테스트로)
- [ ] 화면이 시안 아트보드와 같음 (PR에 스크린샷 + 아트보드 링크)
- [ ] 터치 44px · 대비 4.5:1 · 키보드 포커스 확인
- [ ] 포인트·인증이 걸리면 DB 함수 경유, 감사 로그 대상이면 기록 확인
- [ ] 이 명세와 기획서가 바뀐 내용으로 갱신됨

## 구현 메모 (M2 AI 1차)
- 콘솔 미리보기 수정은 Supabase 직접 대신 `PATCH /api/admin/events/:id/preview`(admin·manager) → 4문항 글만 바꾸고 `status='edited'`·`edited_by`·`edited_at`, 근거·원문 값은 그대로. 감사 `preview.edit`(L2, 바뀐 항목 이름). 다른 기관 행사는 404.
- `GET /api/admin/events`: 기관 행사(승인 대기 먼저) + 원문(`event_sources`, 읽기 전용) + 미리보기(초안 포함) + 부담도 루브릭 + 수정률(`previewStats`). 화면 `/events`(`features/events`).
- 수집 `workers/ai/src/jobs/collect.ts`: 지금은 `fixtures/notices.json` 3건. 일시·장소·비용·신청·정원은 코드 정규식(`jobs/notice.ts`), LLM(소형)은 제목·종류·분류만. `content_hash`(공백·줄바꿈 정규화 sha256)가 같으면 건너뜀. 원문 저장 L1 → 행사 `pending_approval` → `agent_proposals(event_publish, L2)`. 부담도 루브릭(말할 일·인원·시간·신청 0~2)과 단계·기본 포인트(`point_rules.stageN`)는 코드.
- 인젝션 방어(collect@2026-12-07.2): LLM 제목의 숫자는 원문 숫자 안에만(아니면 규칙 분류로 대체), 원문 제목과 글자 2-gram 자카드 < 0.5면 원문 제목으로 대체. 종류·단계·보상은 `ruleKind`(코드)만 쓰고 LLM kind는 `extracted.classify.llmKind`에 참고로 남김, 불일치·제목 대체 건수는 실행 요약에 기록. 승인 실행은 `for update skip locked`.
- 미리보기 `jobs/preview.ts`(상위 모델): 원문 있고 미리보기 없는 행사 → 4문항 + 원문 인용. 인용이 원문에 없거나 원문에 없는 숫자를 쓰면 규칙 초안으로 대체. 저장은 `status='draft'`(청년 앱에 안 보임). 게시된 행사면 `preview_publish`(L2) 제안.
- 승인 후 실행: 워커 `executeApproved`가 approved 제안을 실행(`event_publish` → 행사 게시 + 초안 승인, `preview_publish` → 초안 승인) 후 `executed`/`failed` + 감사.
