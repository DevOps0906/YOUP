# syntax=docker/dockerfile:1
# YOUP api (apps/api · Next.js 16 Route Handlers) — 빌드 컨텍스트: 저장소 루트
# 전제: apps/api/next.config.ts 에 output: 'standalone', outputFileTracingRoot: 저장소 루트
#       GET /api/healthz 가 200을 돌려준다 (compose healthcheck)
ARG NODE_IMAGE=node:24-alpine

FROM ${NODE_IMAGE} AS base
RUN corepack enable
WORKDIR /repo

# 1) 필요한 패키지만 남긴다 (turbo prune)
FROM base AS pruned
COPY . .
RUN pnpm dlx turbo@2.11 prune @youp/api --docker

# 2) 의존성 설치 → 빌드
FROM base AS build
COPY --from=pruned /repo/out/json/ .
RUN --mount=type=cache,id=pnpm,target=/root/.local/share/pnpm/store pnpm install --frozen-lockfile
COPY --from=pruned /repo/out/full/ .
RUN pnpm turbo run build --filter=@youp/api

# 3) 실행 — 비루트 · 산출물만
FROM ${NODE_IMAGE} AS run
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1
RUN addgroup -g 10001 app && adduser -u 10001 -G app -S -H -s /sbin/nologin app
WORKDIR /app
COPY --from=build --chown=10001:10001 /repo/apps/api/.next/standalone ./
COPY --from=build --chown=10001:10001 /repo/apps/api/.next/static ./apps/api/.next/static
USER 10001:10001
EXPOSE 3000
CMD ["node", "apps/api/server.js"]
