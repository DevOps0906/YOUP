@AGENTS.md
@.claude/nomad/TEAM.md

# Claude Code 전용 (이 프로젝트)
- 재진입: 새 세션은 `tasks/NOW.md`부터 읽는다.
- 팀 구성(팀장·팀원 모델, 위임 규격, 위험도별 검증)은 `.claude/nomad/TEAM.md`. 팀원 정의는 `.claude/agents/`, 명령은 `.claude/commands/`, 스킬은 `.claude/skills/`.
- 도구는 `.claude/nomad/bin/<이름>`(저장소 루트에서 실행). 전역에 NOMAD Agent OS가 설치돼 있어도 이 저장소의 파일이 우선한다.
