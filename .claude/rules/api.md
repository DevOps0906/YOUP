---
paths:
  - "apps/api/**"
  - "packages/core/**"
---
# API 영역 규칙 (apps/api · @youp/core 작업 전에 로드)
- Next.js 16 Route Handlers(`src/app/api/**`). 요청·응답은 `packages/core/src/contracts`의 zod 스키마 하나를 앱·콘솔·api가 같이 쓴다.
- 포인트·인증·쿠폰·결정은 DB 함수(`do_checkin`·`stamp_attendance`·`redeem_coupon`·`decide_*` 등)만 호출한다. 금액·한도 로직을 TS로 다시 짜지 않는다.
- service_role·QR 비밀값·외부 API 키는 `src/server/**`에서만 읽는다. 응답·로그에 넣지 않는다.
- QR 토큰은 HMAC 60초 단계 ±1단계만 허용(기획서 11장).
- 계약이 바뀌면 기획서 8장 API 표와 해당 명세(`docs/specs/NN-*.md`)를 같은 PR에서 고친다.
- 컨테이너 헬스 규약: `GET /healthz`(8000). Dockerfile은 `infra/docker/services/api/`.
