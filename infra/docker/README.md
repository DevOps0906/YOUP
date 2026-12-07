# nomad-docker-module 0.1.0 — NOMAD 컨테이너 실행 모듈

blueprints 모듈이 정한 자체 호스팅 서비스를 로컬·단일 서버에서 실행하는 템플릿. 쿠버네티스 등 운영 오케스트레이션은 범위 밖.
설치: `nomad-os module add docker --allow-scripts` → 프로젝트 `infra/docker/`. 설치 전 compose.yml·Dockerfile을 직접 검토한다.
이 compose는 외부 API를 호출하지 않는다(STT·OCR·임베딩 모두 자체 호스팅). 보안 규칙은 [SECURITY.md](SECURITY.md).

## 프로파일
| 프로파일 | 서비스 | 용도 |
|---|---|---|
| core | api · worker | FastAPI 앱 + 잡 워커 |
| security | clamd · clamav-update | files-storage 악성코드 검사 |
| ai-cpu | stt-whisper-cpu · ocr-paddle-cpu · embeddings-cpu | GPU 없이 STT·OCR·임베딩 |
| ai-gpu | stt-whisper-gpu · embeddings-gpu | NVIDIA GPU (OCR GPU는 0.1.0 제외) |
| fetch | models-fetch · models-fetch-ocr | 모델 받기(일회성, 인터넷 접근 컨테이너 중 하나 — api·worker·clamav-update도 외부에 닿는다) |

ai-cpu와 ai-gpu를 함께 켜지 않는다(network alias `stt`·`embed` 중복).

## 시작 순서
1. `supabase start` (Supabase는 compose에 없음). 출력의 URL·anon·service_role 키를 `.env`(`.env.example` 복사)에 넣는다.
2. 앱 코드 준비: `apps/api`(api·worker 공용, `requirements.txt` 필요), `apps/ocr-worker`(OCR 사용 시). 각 services 폴더의 `Dockerfile.dockerignore`는 BuildKit이 Dockerfile 옆에서 찾으므로 복사가 필요 없다. 컨텍스트 경로는 `API_CONTEXT`·`WORKER_CONTEXT`·`OCR_CONTEXT`.
3. 모델 받기(최초 1회, AI 사용 시): `.env`에 `BGE_M3_REVISION`(bge-m3 커밋 해시, 필수) 지정 후 `docker compose --profile fetch run --rm models-fetch` (+ OCR: `models-fetch-ocr`).
4. STT를 쓰면 `.env`에 `STT_IMAGE_CPU`·`STT_IMAGE_GPU`(기본값 없음, 고정 태그 또는 digest)를 지정한다. 확인: `docker buildx imagetools inspect ghcr.io/ggml-org/whisper.cpp:<태그>`로 태그 존재·digest·arch 확인 후 `@sha256`으로 지정.
5. 실행: `docker compose --profile core --profile security up -d` (AI는 `--profile ai-cpu` 또는 `--profile ai-gpu` 추가).
6. 문법 확인(.env 없이): `docker compose -f compose.yml --profile core --profile security --profile ai-cpu --profile ai-gpu --profile fetch config --no-interpolate -q`.

## 네트워크·키
- `nomad-core`(internal): api↔worker 전용. `nomad-ai`(internal): worker↔stt·ocr·embed·clamd 전용. api는 AI·clamd에 직접 닿지 않는다. AI·clamd는 nomad-ai에만 붙고 오프라인(`HF_HUB_OFFLINE=1`).
- worker 내부 HTTP(8001)는 서비스 토큰 필수: `WORKER_INTERNAL_TOKEN`(api·worker만 보유, AI 컨테이너에는 없음). 앱이 요청마다 검증한다.
- `nomad-app`: api·worker 전용(Supabase·결제·알림 공급자 호출). Supabase는 `host.docker.internal:54321`.
- `nomad-egress`: clamav-update·models-fetch만.
- `SUPABASE_SERVICE_ROLE_KEY`는 **worker에만**. api는 anon 키 + 사용자 JWT. rag 검색처럼 service_role이 필요한 오케스트레이션은 worker가 nomad-core 안에서만 제공한다(외부 포트 없음).
- 외부 포트는 api 하나(`127.0.0.1:8000`).
- 프로젝트 앱 규약: api `GET /healthz`(8000), worker 내부 HTTP `/healthz`(8001), ocr 서버 `/healthz`(8080).

## 모듈 ↔ 서비스
| blueprints 모듈 | 서비스 | 프로파일 | 접속(내부) |
|---|---|---|---|
| (공통) | api · worker | core | — |
| files-storage | clamd | security | `clamd:3310` |
| stt-voice | whisper.cpp 서버 | ai-cpu / ai-gpu | `http://stt:8080` |
| ocr-docs | ocr-paddle | ai-cpu | `http://ocr:8080` |
| rag-chat | TEI (bge-m3) | ai-cpu / ai-gpu | `http://embed:80` |

메모: stt-voice adr의 기본 엔진과 다르다 — 0.1.0은 whisper.cpp 공식 서버 이미지, faster-whisper는 0.2. ClamAV `Heuristics.Limits.Exceeded` 응답은 worker가 재시도가 아닌 `quarantined`로 매핑한다.

## 메모리 표 (제안값, 실측으로 조정)
| 서비스 | 제한 | start_period |
|---|---|---|
| clamd | 3GB | 300s |
| embed (TEI) | 4GB | 600s |
| stt (CPU/GPU) | 4GB | 300s |
| ocr | 3GB | 120s |
| api · worker | 512MB | 30s |

depends_on은 AI에 `service_started`만 쓴다(healthy 대기로 막지 않음).

## GPU 요구
NVIDIA 드라이버 + nvidia-container-toolkit. 호스트에서 `nvidia-smi`, 컨테이너에서 `docker run --rm --gpus all <cuda 이미지> nvidia-smi`로 확인. whisper.cpp `main-cuda`는 amd64만.
TEI 태그는 GPU 세대별로 고른다(`TEI_GPU_IMAGE`): Ampere 80 `1.9`, Ampere 86 `86-1.9`, Ada 89 `89-1.9`, Hopper `hopper-1.9`, Turing `turing-1.9`(실험), Blackwell `120-1.9`(실험), 일반 `cuda-1.9`.

## 지원 arch
| 이미지 | amd64 | arm64 |
|---|---|---|
| python (api·worker) | O | O |
| clamav/clamav | O | O |
| whisper.cpp :main | 확인 필요 | 확인 필요 |
| whisper.cpp :main-cuda | O | X |
| TEI cpu-1.9 | O | 확인 필요 |
| TEI cuda-* | O | X |
| paddlepaddle/paddle:3.3.1 | O | 확인 필요 |

## 빌드 전제
- **빌드 전 컨텍스트에 `.env`·키 파일이 없는지 확인**한다(`Dockerfile.dockerignore`가 `.env`·`*.pem`·`*.key`·`.git`을 제외하지만 최종 확인은 사람이).
- 의존성은 해시 고정 lockfile 권고: `pip install --require-hashes -r requirements.txt`(Dockerfile의 pip 줄에 `--require-hashes` 추가).
앱 의존성은 `requirements.txt`(컨텍스트 루트). 자체 이미지는 비루트 uid 10001, `read_only` + tmpfs(`/tmp`). 앱이 쓸 경로는 볼륨으로 추가한다.

## 문제 해결
- 이미지 digest 고정: `docker buildx imagetools inspect <image:tag>`의 index digest를 `image:tag@sha256:...`로 교체(SECURITY.md).
- clamd 첫 기동 지연: clamav-update가 DB를 받을 때까지(수 분) clamd는 대기한다(`service_healthy`). 안 뜨면 `docker compose logs clamav-update`.
- clamd가 안 뜸: `read_only` 때문일 수 있다 — `docker compose logs clamd` 후 tmpfs 경로 추가(실측 필요).
- TEI가 bge-m3를 못 읽음: bge-m3 지원은 실측 필요 — `models-fetch` 결과(`/data/bge-m3`)와 TEI 버전 확인.
- `host.docker.internal` 연결 실패: Supabase가 켜져 있는지, Linux면 `extra_hosts` 적용 여부 확인.

## 다음 단계
- 0.2: faster-whisper GPU 워커(프로젝트 `apps/` 코드 필요), OCR GPU 변형, Docker secrets 병행, SBOM 자동화.
- 확인 필요 항목(주석 표시): whisper.cpp 헬스체크 실측·`whisper-server` entrypoint 존재, TEI·clamd 헬스체크 명령, PaddleOCR 서빙 포트·모델 받기.
