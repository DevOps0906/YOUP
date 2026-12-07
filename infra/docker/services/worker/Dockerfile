# syntax=docker/dockerfile:1
# worker 템플릿 — 앱 코드·requirements.txt는 프로젝트 것(빌드 컨텍스트 루트). 확인일 2026-10-28
ARG PYTHON_IMAGE=python:3.14.10-slim-trixie

FROM ${PYTHON_IMAGE} AS builder
WORKDIR /build
COPY requirements.txt ./
RUN python -m venv /opt/venv \
 && /opt/venv/bin/pip install --no-cache-dir -r requirements.txt

FROM ${PYTHON_IMAGE}
ENV PATH=/opt/venv/bin:$PATH PYTHONUNBUFFERED=1 PYTHONDONTWRITEBYTECODE=1
RUN groupadd --gid 10001 app \
 && useradd --uid 10001 --gid 10001 --no-create-home --shell /usr/sbin/nologin app \
 && mkdir -p /app && chown 10001:10001 /app
COPY --from=builder /opt/venv /opt/venv
COPY --chown=10001:10001 . /app
WORKDIR /app
USER 10001:10001
EXPOSE 8001
HEALTHCHECK --interval=30s --timeout=5s --start-period=30s --retries=3 \
  CMD ["python", "-c", "import urllib.request as u; u.urlopen('http://127.0.0.1:8001/healthz', timeout=3)"]
# 프로젝트 워커 진입점. 내부 HTTP(8001) /healthz 제공이 전제
CMD ["python", "-m", "app.worker"]
