---
paths:
  - "docs/**"
---
# 문서 영역 규칙 (docs/** 작업 때만 로드)
- 기획 문서는 `.claude/skills/plan-docs/SKILL.md`의 체계·길이 상한을 따른다. 한 사실은 한 곳에만 쓰고 링크한다.
- 정본: 기획 `docs/YOUP_개발기획서.md` · UI `docs/design/UI_디자인_명세.md` · 기능 `docs/specs/NN-*.md` · 결정 `docs/decisions/NNNN-*.md`.
- 결정이 바뀌면 기존 결정 문서를 고치지 말고 새 번호로 추가해 이전 문서를 대체한다고 적는다.
- 그림은 `docs/diagrams/*.mmd`(Mermaid)로만. 저장 후 `.claude/nomad/bin/mmd-check` 통과.
- 문서는 한국어, 코드 식별자는 영어.
