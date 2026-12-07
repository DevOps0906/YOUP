# NOW — 재진입 스냅샷 (30줄 이내, 매 작업 끝에 덮어쓴다)

- 갱신: 2026-12-07 09:40
- 현재 작업: 저장소 골격 — NOMAD Agent OS 템플릿 · docker 모듈 적용 — 상태: 완료
- 마지막으로 한 일: AGENTS.md(YOUP 정본) · CLAUDE.md · .claude/.codex/.gemini 설정 · infra/docker(참고 템플릿) · nomad-modules.json 추가
- 다음 한 걸음: `.claude/rules/*.md`의 `paths:`를 YOUP 경로(apps/youth·console·api, packages/db)로 맞춘 뒤, 모노레포 골격(pnpm · turbo) 생성
- 열린 결정(사용자 확인 필요): 규칙 파일 YOUP 경로 적용 여부 · 레포 Private 전환
- 주의(이번 작업에서 알게 된 함정): `.claude/rules/*.md`는 아직 템플릿 기본값(apps/web·FastAPI·supabase/) — AGENTS.md 7장 표와 다름. infra/docker는 FastAPI 전제라 그대로 실행하지 않음
- SDLC 단계: 05 기술설계
- 담당 모델/역할: Orchestrator · Opus 5.5
- 수정 파일: AGENTS.md, CLAUDE.md, .claude/**, .codex/**, .gemini/**, .geminiignore, .gitignore, infra/**, nomad-modules.json, tasks/**
- 테스트 상태: 미실행(코드 없음)
- 남은 작업: 규칙 파일 경로 정합 · tasks/README.md 작업 표 채우기 · 모노레포 골격
