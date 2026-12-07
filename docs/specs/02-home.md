# 02. 첫 화면 (오늘은 어떻게 즐기고 싶나요?)

| 항목 | 내용 |
| --- | --- |
| 목표 | 관심과 ‘오늘의 방식’ 0~3을 고르면 그만큼만 추천받는다. 참여한 날에는 ‘더 해도, 쉬어도 괜찮아요’로 바뀐다. |
| 일정 | 3~4주 |
| 작업 위치 | `apps/youth/src/app/(tabs)/page.tsx` · `apps/youth/src/features/home` |

## 시안 화면
- [첫 화면 (참여 전)](https://claude.ai/artifact/PgB6FNTymF51QxACWKJBdB#artboard-Home) — `/`
- [첫 화면 (참여 후)](https://claude.ai/artifact/PgB6FNTymF51QxACWKJBdB#artboard-HomeAfter) — `/ (참여 후 상태)`

## 수용 기준
1. **청년** · 관심 칩을 누르면 → 선택이 바로 저장되고(낙관적 갱신) 개수가 바뀐다
2. **청년** · 오늘의 방식 2를 고르고 ‘첫걸음 추천 받기’를 누르면 → /today로 가고, 추천 후보 단계가 0~2로 제한된다
3. **MBTI를 끝낸 청년** · 첫 화면에 오면 → MBTI 권유 배너가 보이지 않는다
4. **오늘 QR 인증을 한 청년** · 홈 탭을 누르면 → 잔액과 ‘오늘 한 번 참여했어요’ 문구가 보인다

## API
- Supabase 직접 갱신: `profiles.today_mode`, `profiles.interests` (RLS 본인)

## DB
- `profiles`
- `mbti_results` (배너 여부)
- `checkins` (오늘 참여 여부)
- `point_balances`

## 예외 · 빈 상태 · 주의
- 관심 0개도 진행 가능
- 오프라인이면 마지막 선택을 기기에 두고 다시 연결될 때 저장

## 시안 → 구현 메모
- 첫 화면 (참여 전): MBTI를 끝냈으면 배너 숨김. 관심 0개여도 진행 가능
- 첫 화면 (참여 후): 같은 경로·같은 컴포넌트. 상태만 다름

## 테스트
- 컴포넌트: Chip aria-pressed 토글
- E2E: 방식 변경 → /today 후보 단계 범위 확인

## 완료 기준
- [ ] 위 수용 기준 전부 통과 (E2E 또는 SQL 테스트로)
- [ ] 화면이 시안 아트보드와 같음 (PR에 스크린샷 + 아트보드 링크)
- [ ] 터치 44px · 대비 4.5:1 · 키보드 포커스 확인
- [ ] 포인트·인증이 걸리면 DB 함수 경유, 감사 로그 대상이면 기록 확인
- [ ] 이 명세와 기획서가 바뀐 내용으로 갱신됨

## 구현 메모
- 관심·오늘의 방식은 Supabase 직접 갱신 대신 `GET`·`PATCH /api/profile`(api 경유, 본인 행만)로 저장한다. 관심 값은 영어 코드 8개(`exhibition`·`performance`·`book`·`walk`·`music`·`movie`·`craft`·`photo`, 화면 이름은 `interestLabels`). 칩은 누르는 즉시 바뀌고 실패하면 마지막 저장값으로 되돌린다.
- MBTI 배너 숨김 기준: `GET /api/profile`의 `surveys.mbti`(완료 기록 또는 `mbti_results` 있음). 참여 후 상태에는 배너·선택 영역을 그리지 않는다.
- 아직 하지 않은 생활 설문·이번 달 상태 체크는 첫 화면(참여 전)에 링크 카드로 보인다.
- 오늘의 방식 4개 문구는 시안 확인 전 자리 문구(`features/home/homeOptions.ts`).
- 수용 기준 2: `services/recommend.ts`가 `profiles.today_mode`를 후보·저장된 추천 모두의 단계 상한으로 쓴다(통합 단계에서 연결). 후보가 없으면 0단계 온라인 1개.