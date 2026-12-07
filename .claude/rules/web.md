---
paths:
  - "apps/youth/**"
  - "apps/console/**"
  - "packages/ui/**"
---
# 화면 영역 규칙 (청년 앱 · 기관 콘솔 · @youp/ui 작업 전에 로드)
- NOMAD 전역 설치 시 `~/.claude/skills/stack-nextjs/SKILL.md`를 먼저 읽는다.
- 정답은 시안: `docs/design/UI_디자인_명세.md` + 기획서 4장 화면→경로 표. 토큰은 `packages/ui`(Tailwind preset)에만 두고 새 색·크기를 만들지 않는다.
- 정적 빌드(`output: 'export'`): Server Actions · Route Handlers · 동적 경로 `[id]` 금지 → `/event?id=` 쿼리 경로.
- 읽기는 `@youp/supabase`(anon 키 + RLS), 포인트·인증이 걸린 쓰기는 `apps/api` 호출. service_role·LLM 키를 화면 앱에 넣지 않는다.
- 경로 파일(`app/`)은 얇게, 로직은 `src/features/<명세 slug>/`. 두 앱이 함께 쓰면 `packages/ui`로 올린다. 앱끼리 import 금지.
- 상태(빈·로딩·오류)는 UI 명세 5장대로. 화면 PR에는 시안 아트보드 링크 + 스크린샷.
