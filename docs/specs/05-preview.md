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
