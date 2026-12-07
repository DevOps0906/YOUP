# infra — 실행 환경

## 현재 상태
- `infra/docker/`는 NOMAD docker 모듈 0.1.0을 그대로 설치한 **참고 템플릿**입니다(기록: 루트 `nomad-modules.json`).
- 이 템플릿은 FastAPI api + worker를 전제로 합니다. YOUP는 기획서 2장대로 **Next.js Route Handlers(`apps/api`) + `workers/ai` + self-hosted Supabase**를 씁니다.
- 따라서 `infra/docker/compose.yml`을 그대로 실행하지 않습니다. 기획서의 Docker Compose 7컨테이너 + Caddy 구성은 해당 작업(tasks/README.md)에서 이 템플릿을 참고해 새로 만듭니다.

## 템플릿에서 그대로 가져올 원칙
- `service_role` 키는 worker(및 api 서버)에만, 외부 노출 포트는 `127.0.0.1`만.
- 비밀은 `.env`(커밋 금지), 이름만 `.env.example`에.
- 보안 점검 항목은 `infra/docker/SECURITY.md`를 따른다.

## 주의
- `infra/docker/` 안의 파일은 모듈이 관리합니다. 직접 고치지 말고, 바꿀 내용은 YOUP용 compose 파일에 반영합니다.
- 모듈 라이선스는 Proprietary입니다. 레포 공개 범위를 바꿀 때 함께 고려합니다.
