# syntax=docker/dockerfile:1
# ai-worker — 빌드 컨텍스트는 모노레포 루트. 확인일 2026-12-07
# 전제: workers/ai/package.json name "@youp/ai-worker", build → dist/index.js,
#       pnpm-workspace.yaml에 injectWorkspacePackages: true (pnpm deploy 요구사항)
ARG NODE_IMAGE=node:24.23-trixie-slim

FROM ${NODE_IMAGE} AS builder
ENV PNPM_HOME=/pnpm PATH=/pnpm:$PATH
RUN corepack enable
WORKDIR /repo
COPY . .
RUN --mount=type=cache,id=pnpm,target=/pnpm/store \
    pnpm install --frozen-lockfile --filter "@youp/ai-worker..." \
 && pnpm --filter @youp/ai-worker build \
 && pnpm --filter @youp/ai-worker deploy --prod /out

FROM ${NODE_IMAGE}
ENV NODE_ENV=production
RUN groupadd --gid 10001 app \
 && useradd --uid 10001 --gid 10001 --no-create-home --shell /usr/sbin/nologin app
WORKDIR /app
COPY --from=builder --chown=10001:10001 /out ./
USER 10001:10001
EXPOSE 8001
HEALTHCHECK --interval=30s --timeout=5s --start-period=30s --retries=3 \
  CMD ["node", "-e", "fetch('http://127.0.0.1:8001/healthz').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"]
CMD ["node", "dist/index.js"]
