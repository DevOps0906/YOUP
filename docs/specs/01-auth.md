# 01. 가입 · 계정

| 항목 | 내용 |
| --- | --- |
| 목표 | 이름·연락처 없이 소셜 로그인 한 번으로 시작하고, 가입 즉시 웰컴 +500P를 받는다. |
| 일정 | 1~2주 |
| 작업 위치 | `apps/youth/src/app/(auth)/signup` · `apps/youth/src/features/auth` · `apps/api/src/app/api/auth/callback` · `apps/api/src/app/api/account` |

## 시안 화면
- [소셜 로그인 가입](https://claude.ai/artifact/PgB6FNTymF51QxACWKJBdB#artboard-Signup) — `/signup`
- [설정 · 알림 · 개인정보](https://claude.ai/artifact/PgB6FNTymF51QxACWKJBdB#artboard-Settings) — `/me/settings`

## 수용 기준
1. **처음 온 청년** · 카카오로 시작하기를 누르면 → 동의 화면 뒤 첫 화면(/)으로 가고, 원장에 `signup +500` 한 줄이 생긴다
2. **이미 가입한 청년** · 같은 카카오 계정으로 다시 로그인하면 → 포인트가 다시 쌓이지 않고 첫 화면으로 간다 (idempotency_key `signup:<id>`)
3. **기관 링크로 온 청년** · `youp.kr/j/<code>`로 들어와 가입하면 → `profiles.joined_via_link`와 `org_id`가 채워진다
4. **탈퇴하려는 청년** · 설정 › 탈퇴하기를 두 번 확인하면 → 로그인이 끊기고 `profiles.deleted_at`이 채워지며, 집계에서 빠진다

## API
- `POST /api/auth/callback` — 프로필 생성 · 가입 포인트
- `DELETE /api/account` — 탈퇴 (확인 토큰 필요)

## DB
- `profiles` (닉네임·연령대·동네만)
- `org_links`
- `award_points(…,'signup',…)`

## 예외 · 빈 상태 · 주의
- 제공사 로그인 취소 → 가입 화면에 그대로, 안내 없음
- 닉네임 중복 허용 (식별자는 id)
- 만 19세 미만 선택지 없음 (연령대 19-24부터)

## 시안 → 구현 메모
- 소셜 로그인 가입: 제공사 버튼 색은 각 사 가이드 색 그대로. 약관 문구 링크 연결
- 설정 · 알림 · 개인정보: 탈퇴는 확인 2단계. 원장은 법정 보관 후 익명화

## 테스트
- E2E: 카카오 테스트 계정 가입 → 원장 1줄
- SQL: 같은 사용자 signup 두 번 → 1줄
- 권한: 다른 사용자 프로필 select → 0행

## 완료 기준
- [ ] 위 수용 기준 전부 통과 (E2E 또는 SQL 테스트로)
- [ ] 화면이 시안 아트보드와 같음 (PR에 스크린샷 + 아트보드 링크)
- [ ] 터치 44px · 대비 4.5:1 · 키보드 포커스 확인
- [ ] 포인트·인증이 걸리면 DB 함수 경유, 감사 로그 대상이면 기록 확인
- [ ] 이 명세와 기획서가 바뀐 내용으로 갱신됨
