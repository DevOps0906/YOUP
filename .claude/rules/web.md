---
paths:
  - "apps/youth/**"
  - "apps/console/**"
  - "packages/ui/**"
---
# 화면 영역 규칙 (청년 앱 · 기관 콘솔 · UI 패키지 작업 때만 로드)
- 먼저 `.claude/skills/stack-nextjs/SKILL.md`를 읽는다.
- 화면은 디자인 시안 그대로. 근거는 `docs/design/UI_디자인_명세.md`의 해당 화면 장과 `docs/specs/NN`(기획서 통독 금지).
- 색·크기·간격은 `@youp/ui` 토큰만. hex·px 직접 금지.
- 상태(빈·로딩·오류·성공)를 명세대로 모두 구현하고, `.claude/nomad/bin/shot <URL>`로 3구간(~767 / 768~1199 / 1200~)을 확인한다.
- 정적 빌드(`output: 'export'`): Server Actions 금지, 동적 경로 `[id]` 대신 `?id=` 쿼리.
- 읽기는 `@youp/supabase`(anon 키 + RLS), 포인트·인증이 걸린 쓰기는 `apps/api`만 부른다. 앱·콘솔에 service_role·LLM 키·금액 계산 금지.
- 청년 화면에 ‘고립’·진단 표현 금지. 콘솔에는 집계(5명 미만 숨김)만.
