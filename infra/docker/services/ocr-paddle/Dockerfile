# syntax=docker/dockerfile:1
# ocr-paddle 템플릿(CPU) — 서버 코드·requirements.txt(paddleocr==3.7.0 등)는 프로젝트 apps/ocr-worker 것
# 베이스 paddlepaddle/paddle:3.3.1 (확인일 2026-10-28). 내장 python 버전·휠 호환은 확인 필요
FROM paddlepaddle/paddle:3.3.1

ENV PYTHONUNBUFFERED=1 PYTHONDONTWRITEBYTECODE=1 PADDLE_PDX_CACHE_HOME=/models
RUN groupadd --gid 10001 app \
 && useradd --uid 10001 --gid 10001 --no-create-home --shell /usr/sbin/nologin app \
 && mkdir -p /app /models && chown 10001:10001 /app /models
WORKDIR /app
COPY requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt
COPY --chown=10001:10001 . /app
USER 10001:10001
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=5s --start-period=120s --retries=3 \
  CMD ["python", "-c", "import urllib.request as u; u.urlopen('http://127.0.0.1:8080/healthz', timeout=3)"]
CMD ["python", "-m", "app.main"]
