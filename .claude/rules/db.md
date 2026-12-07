---
paths:
  - "packages/db/**"
---
# DB 영역 규칙 (packages/db 작업 전에 로드)
- NOMAD 전역 설치 시 `~/.claude/skills/stack-supabase/SKILL.md`를 먼저 읽는다.
- 마이그레이션: `packages/db/supabase/migrations/NNNN_설명.sql`(예: `0002_console_views.sql`). 적용된 파일 수정 금지.
- 새 테이블 = RLS 활성 + 정책 + 정책 컬럼 인덱스 + 코멘트 한 줄. 운영자 노출은 `k_anon` 집계 뷰로만.
- 포인트·인증 함수는 `security definer` + service_role에만 execute. `points_ledger`는 멱등 키.
- 변경마다 `packages/db/tests/`에 SQL 테스트를 추가하고 `infra/docker/scripts/db-test.ps1`로 빈 DB 적용 + 테스트를 통과시킨다.
- 스키마가 바뀌면 `src/types.gen.ts` 재생성, 기획서 7장 ERD·`docs/diagrams/07_*.mmd` 갱신.
- 위험도는 항상 **높음**(착수 전 계획 검토 + security/contract 리뷰).
