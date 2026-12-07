# 09. 어땠나요? · 다음 걸음 · 문화 다이어리

| 항목 | 내용 |
| --- | --- |
| 목표 | 다녀온 뒤 3택으로 답하면(+50P) 다음 추천이 바뀐다. 단계는 권하기만 하고 강요하지 않는다. |
| 일정 | 7~8주 |
| 작업 위치 | `apps/youth/src/features/{feedback,diary}` · `apps/api/src/app/api/{feedback,next-step}` · `packages/core/src/domain/stages.ts` |

## 시안 화면
- [참여 인증 완료 · 어땠나요?](https://claude.ai/artifact/PgB6FNTymF51QxACWKJBdB#artboard-CheckinDone) — `/checkin/done?id=`
- [다음 걸음 추천](https://claude.ai/artifact/PgB6FNTymF51QxACWKJBdB#artboard-NextStep) — `/checkin/next`
- [기록 · 문화 다이어리](https://claude.ai/artifact/PgB6FNTymF51QxACWKJBdB#artboard-Diary) — `/diary`
- [콘솔 · 단계·사다리 설정](https://claude.ai/artifact/82yyUMYhPciBp3Stzxunvt#artboard-Ladder) — `/ladder`

## 수용 기준
1. **청년** · ‘좋았어요’를 두 번 연속 남기면 → 다음 걸음에 같은 단계 1개와 한 칸 위 1개가 함께 보인다 (`suggest_next=true`)
2. **청년** · ‘조금 힘들었어요’를 남기면 → 다음 추천이 한 단계 낮아진다 (`user_stage_history`)
3. **청년** · 한 줄 소감을 쓰면 → ai-worker가 요약·태그를 붙이고 다이어리에 보인다
4. **청년** · 다음 걸음에서 ‘지금은 여기까지’를 누르면 → 아무 압박 문구 없이 홈으로 간다

## API
- `POST /api/feedback` → `submit_feedback()`
- `GET /api/next-step`

## DB
- `feedback`, `user_stage_history`, `profiles.current_stage/suggest_next`

## 예외 · 빈 상태 · 주의
- 다음 걸음 화면은 남긴 답 1개에 맞는 내용만 (시안의 탭은 시연용)
- 같은 인증에 피드백 두 번 → 거절

## 시안 → 구현 메모
- 참여 인증 완료 · 어땠나요?: 소감은 200자 제한, 이름 없이 다음 사람 미리보기에 쓰일 수 있음 고지
- 다음 걸음 추천: 시안의 3개 탭은 세 경우를 보여 주기 위한 것. 실제 화면은 사용자가 남긴 답 1개에 맞는 내용만 보여 주고 탭은 없음
- 기록 · 문화 다이어리: 기록 0건이면 ‘첫 기록은 QR 인증 후 생겨요’ 빈 상태
- 단계·사다리 설정: 화면에서 직접 수정 불가. ‘변경 제안하기’만

## 구현 메모
- `GET /api/next-step`: 마지막 `feedback` 1건 + `profiles.current_stage/suggest_next`로 `candidate_events` 재정렬(부담 낮은 순 → 이동 짧은 순). 방금 다녀온 활동은 빼고 최대 2개.
  - `hard` → `easier`: max(0, min(현재 단계, 다녀온 활동 단계−1)) 이하 후보
  - `good` 2회(`suggest_next`) → `step_up`: 같은 단계 1(`main`) + 한 칸 위 1(`alt`)
  - 그 외(`good` 1회·`so_so`) → `same`, 답 없음 → `none`. 같은 단계가 모자라면 한 칸 아래로만 채운다.
  - 제목·안내·이유 문장은 코드(`nextStepCopy`·`nextStepReason`), LLM 없음. 화면은 탭 없이 이 결과 하나만, ‘지금은 여기까지’는 홈.
- `GET /api/diary?month=YYYY-MM`(기본 이번 달): 정상 인증(`checkins.status='ok'`)+소감·AI 요약/태그, 단계별 누적 참여, 그 달 `user_stage_history`. 전체 0건이면 ‘첫 기록은 QR 인증 후 생겨요’.
- `GET /api/admin/ladder`(운영자): 단계 설명 초안·규칙은 api 상수(`LADDER_STAGES`·`LADDER_RULES`), 포인트는 `point_rules`(stage0~3), 단계별 인원은 기관 소속 청년 `k_anon`(5명 미만 null). 화면은 읽기 전용, ‘변경 제안하기’는 안내만(제안 작성 미구현).
- 단계 설명 문구와 규칙 상수는 기관 확정 후 `packages/core/src/domain/stages.ts`로 옮길 것.

## 테스트
- SQL: good→good → suggest_next
- SQL: hard → 단계 -1 (0이면 유지)
- E2E: 피드백 → 다음 걸음 내용

## 완료 기준
- [ ] 위 수용 기준 전부 통과 (E2E 또는 SQL 테스트로)
- [ ] 화면이 시안 아트보드와 같음 (PR에 스크린샷 + 아트보드 링크)
- [ ] 터치 44px · 대비 4.5:1 · 키보드 포커스 확인
- [ ] 포인트·인증이 걸리면 DB 함수 경유, 감사 로그 대상이면 기록 확인
- [ ] 이 명세와 기획서가 바뀐 내용으로 갱신됨
