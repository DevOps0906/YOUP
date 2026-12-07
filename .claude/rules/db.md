---
paths:
  - "packages/db/**"
---
# DB 영역 규칙 (packages/db 작업 때만 로드)
- 먼저 `.claude/skills/stack-supabase/SKILL.md`를 읽는다.
- 마이그레이션 파일명: `NNNN_<설명>.sql`(4자리 순번, 예 `0002_kiosk_devices.sql`). 적용된 파일은 수정하지 않고 새 번호로 추가한다.
- 새 테이블 = RLS 활성 + 정책 + 정책 컬럼 인덱스 + 코멘트 한 줄. 금액은 정수(원).
- 포인트·인증·쿠폰 로직은 security definer 함수로만, 실행 권한은 service_role만.
- 기관용 뷰는 5명 미만 그룹을 숨긴다(k-익명). `audit_log`는 추가만.
- 스키마를 바꾼 작업은 검증·타입·ERD를 함께 갱신한다.
  - 검증: `pnpm db:reset` → `packages/db/tests/test_smoke.sql`
  - 타입: `packages/db/src/types.gen.ts` (자동 생성, 손으로 고치지 않음)
  - ERD: `.claude/nomad/bin/sql2erd packages/db/supabase/migrations -o docs/diagrams/erd.mmd --match <영역>`
