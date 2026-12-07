---
paths:
  - "infra/**"
---
# 인프라 영역 규칙 (infra/** 작업 전에 로드)
- 원본: nomad-docker-module 0.1.0을 YOUP용으로 개조(`infra/docker/README.md` "원본과 다른 점"). 보안 기본값(비루트 uid 10001 · `read_only` · `cap_drop: ALL` · `no-new-privileges`)을 지운다면 이유를 README에 적는다.
- 네트워크: `youp-core`(internal, api↔worker↔db) · `youp-app`(외부 호출). 외부 포트는 `127.0.0.1` 바인딩만.
- `SUPABASE_SERVICE_ROLE_KEY`·LLM 키는 api·worker에만. `.env`는 커밋 금지, `.env.example`에 이름만.
- 이미지 태그는 고정, 운영 전 `@sha256` digest 고정(`infra/docker/SECURITY.md`).
- 변경 후 `docker compose -f infra/docker/compose.yml --profile db --profile core config -q`와 `scripts/db-test.ps1` 통과.
- 새 의존성·노출 면·키 권한 변경은 위험도 **높음**.
