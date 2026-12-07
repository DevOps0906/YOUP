---
paths:
  - "workers/ai/**"
---
# AI 워커 영역 규칙 (workers/ai 작업 전에 로드)
- 숫자와 판정은 코드, 설명과 요약은 LLM. 원문 일시·장소·비용·포인트를 LLM 출력으로 덮어쓰지 않는다.
- LLM 출력은 JSON 구조화 출력 → 코드 검증(후보 안의 id · 금액 재계산 · 금지어 ‘고립’·진단). 실패하면 규칙 기반으로 대체.
- 실행 전 `agent_permissions` 등급 확인: L0 바로 · L1 실행 후 보고 · L2 `agent_proposals` 승인 후 · L3 제안만. 모든 실행은 `audit_log`.
- 프롬프트·출력 스키마는 `src/prompts`에 버전 관리, 바꿀 때마다 `src/eval` 골든 셋 30건 통과.
- 임베딩은 1536차원(DB `vector(1536)`). 월 비용 상한 초과 시 상위 모델 호출 중단.
- 컨테이너는 `infra/docker`의 worker(포트 공개 없음, 내부 `/healthz` 8001).
