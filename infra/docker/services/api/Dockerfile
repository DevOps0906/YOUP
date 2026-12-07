# syntax=docker/dockerfile:1
# api(Next.js 16 Route Handlers) — 빌드 컨텍스트는 모노레포 루트. 확인일 2026-12-07
# 전제: apps/api/package.json name "@youp/api", next.config의 output: 'standalone', 루트 packageManager(pnpm) 고정
ARG NODE_IMAGE=node:24.23-trixie-slim

FROM ${NODE_IMAGE} AS builder
ENV PNPM_HOME=/pnpm PATH=/pnpm:$PATH NEXT_TELEMETRY_DISABLED=1
RUN corepack enable
WORKDIR /repo
COPY . .
RUN --mount=type=cache,id=pnpm,target=/pnpm/store \
    pnpm install --frozen-lockfile --filter "@youp/api..." \
 && pnpm --filter @youp/api build

FROM ${NODE_IMAGE}
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 PORT=8000 HOSTNAME=0.0.0.0
RUN groupadd --gid 10001 app \
 && useradd --uid 10001 --gid 10001 --no-create-home --shell /usr/sbin/nologin app
WORKDIR /app
COPY --from=builder --chown=10001:10001 /repo/apps/api/.next/standalone ./
COPY --from=builder --chown=10001:10001 /repo/apps/api/.next/static ./apps/api/.next/static
USER 10001:10001
EXPOSE 8000
HEALTHCHECK --interval=30s --timeout=5s --start-period=30s --retries=3 \
  CMD ["node", "-e", "fetch('http://127.0.0.1:8000/healthz').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"]
CMD ["node", "apps/api/server.js"]
