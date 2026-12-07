# SECURITY — docker 모듈 운영·보안 규칙

## 네트워크
- `nomad-core`(internal): api↔worker. `nomad-ai`(internal): worker↔stt·ocr·embed·clamd. api는 AI·clamd에 직접 닿지 않는다.
- worker 내부 HTTP(8001)는 서비스 토큰 `WORKER_INTERNAL_TOKEN` 필수(api·worker만 보유, AI 컨테이너에는 없음, 앱이 검증).
- `extra_hosts: host-gateway`로 api·worker는 호스트의 로컬 포트(Supabase 54321 외 54322 DB 등)에도 닿는다. 호스트 방화벽·바인딩으로 필요한 포트만 열고, api·worker의 egress 범위는 `nomad-app`에서 별도 제한을 고려한다.
- `nomad-app`: api·worker만(Supabase·결제·알림 공급자 호출). `nomad-egress`: clamav-update·models-fetch만.
- AI·clamd 실행 컨테이너는 nomad-ai에만 붙고 오프라인(`HF_HUB_OFFLINE=1`, `TRANSFORMERS_OFFLINE=1`).
- 호스트 포트는 api 하나, 기본 `127.0.0.1` 바인딩. 외부 공개는 앞단 리버스 프록시(TLS)로, 포트 직접 개방 금지.
- 이 compose는 외부 AI API를 호출하지 않는다. 제3자 음성은 외부 API로 보내지 않는다(stt-voice 규칙).

## 키·비밀
- `.env`는 커밋 금지(`.gitignore`), `.env.example`은 값 없이 키 이름만.
- `SUPABASE_SERVICE_ROLE_KEY`는 worker에만(contracts/ACCESS.md). api는 anon 키 + 사용자 JWT. AI·clamd에는 Supabase 키 없음.
- 키가 노출되면 즉시 재발급하고 `docker compose up -d --force-recreate`. 이미지·로그에 키를 굽지 않는다.
- Docker secrets 병행은 0.2.

## 컨테이너 권한
- 자체 이미지(api·worker·ocr): 비루트 uid 10001, `read_only`, tmpfs `/tmp`, `cap_drop: ALL`, `no-new-privileges`, 리소스 제한, exec-form CMD, HEALTHCHECK(`python -c` urllib).
- 공식 이미지(clamav·TEI·whisper.cpp): `user` 덮어쓰기·`cap_drop: ALL` 금지(기동 실패), `no-new-privileges`만. 쓰기 경로는 볼륨·tmpfs.
- models-fetch는 named volume 쓰기를 위해 **root로 일회성 실행**하며 `huggingface_hub`는 버전 고정, bge-m3는 `BGE_M3_REVISION`(커밋 해시 필수)·`allow_patterns`(safetensors·tokenizer·config만)로 받는다. `nomad-egress`만 쓴다. 평소에는 켜지 않는다.
- GPU: 호스트의 nvidia-container-toolkit에만 접근하며 GPU 서비스(`ai-gpu`)에만 장치를 예약한다. docker.sock 마운트·`privileged` 금지.

## 이미지 고정 절차
1. 태그는 버전 고정(latest 금지), 확인일을 주석으로 남긴다(현재 2026-10-28).
2. 설치 후 `docker buildx imagetools inspect <image:tag>`로 index digest를 얻어 `image:tag@sha256:<digest>`로 교체한다.
3. whisper.cpp 이미지는 기본값이 없다 — `STT_IMAGE_CPU`·`STT_IMAGE_GPU`에 고정 태그 또는 digest를 지정해야 기동한다.
4. 갱신 주기마다 새 태그 확인 → 취약점 스캔 → digest 교체 → 기능 확인.

## 취약점 스캔·SBOM (절차만, 자동화는 0.2)
- 스캔: `docker scout cves <image>` 또는 `trivy image <image>`(선택).
- SBOM: `syft <image> -o spdx-json > sbom-<service>.spdx.json`(선택). 릴리스마다 보관한다.
- 배포 전 `secscan`으로 비밀·노출 면을 확인한다.

## 모델 라이선스 메모 (상업 이용 전 원문 확인)
- whisper(OpenAI) 모델: MIT. whisper.cpp: MIT.
- bge-m3(BAAI): MIT로 알려짐 — 모델 카드 확인 필요. TEI: Apache-2.0.
- PaddleOCR·PaddlePaddle·모델: Apache-2.0. ClamAV: GPL-2.0(이미지 그대로 사용, 수정 배포 시 조건 확인).
- nvidia/cuda·CUDA 런타임 이미지는 NVIDIA EULA 적용.
