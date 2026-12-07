---
paths:
  - "docs/**"
---
# 문서 영역 규칙 (docs/** 작업 전에 로드)
- 정본: 기획 `docs/YOUP_개발기획서.md` · UI `docs/design/UI_디자인_명세.md` · 기능 `docs/specs/NN-*.md` · 결정 `docs/decisions/NNNN-*.md`. 같은 내용을 두 곳에 쓰지 않고 링크한다.
- 명세 형식: 목표 · 시안 링크 · 작업 위치 · 수용 기준 · API · DB · 예외 · 테스트 · 완료 기준.
- 결정을 바꾸면 기존 ADR을 고치지 말고 새 번호 ADR로 대체를 기록한다.
- 그림은 `docs/diagrams/*.mmd`(Mermaid)로만. 시안과 구현이 다른 점은 UI 명세 5장에만 적는다.
