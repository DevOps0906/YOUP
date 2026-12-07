---
paths:
  - "apps/api/**"
  - "workers/**"
  - "packages/core/**"
---
# 서버 영역 규칙 (api · ai-worker · 공통 계약 작업 때만 로드)
- 먼저 `.claude/skills/stack-nextjs/SKILL.md`(Route Handlers 장)를 읽는다. 보안이 걸리면 `.claude/skills/security-baseline/SKILL.md`도.
- 요청·응답은 `packages/core/src/contracts`의 zod 스키마 하나로. 바꾸면 앱·콘솔·api 소비 코드를 같은 작업에서 맞추고 기획서 8장 표를 갱신한다.
- LLM·service_role·QR 비밀값은 `apps/api`·`workers/ai`에만. 모델·제공자는 설정값으로(하드코딩 금지).
- 포인트·인증·쿠폰은 DB 함수(`award_points`·`do_checkin`·`redeem_coupon`…)만 호출. 코드에서 금액 계산 금지, 쓰기 요청에는 멱등 키.
- LLM 출력은 구조화 출력 + 코드 검증을 거친 뒤에만 저장·노출한다(기획서 9장).
- 컨테이너 실행 방식이 바뀌면 `infra/compose.yml`과 `infra/README.md`를 같은 작업에서 맞춘다.
