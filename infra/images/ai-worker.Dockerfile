# syntax=docker/dockerfile:1
# YOUP ai-worker (workers/ai · 패키지 이름 @youp/ai-worker) — 빌드 컨텍스트: 저장소 루트
# 전제: build 결과가 workers/ai/dist/index.js 이고, 그 안에서 cron 일정(기획서 9장)을 돌린다
ARG NODE_IMAGE=node:24-alpine

FROM ${NODE_IMAGE} AS base
RUN corepack enable
WORKDIR /repo

FROM base AS pruned
COPY . .
RUN pnpm dlx turbo@2.11 prune @youp/ai-worker --docker

FROM base AS build
COPY --from=pruned /repo/out/json/ .
RUN --mount=type=cache,id=pnpm,target=/root/.local/share/pnpm/store pnpm install --frozen-lockfile
COPY --from=pruned /repo/out/full/ .
RUN pnpm turbo run build --filter=@youp/ai-worker \
 && pnpm prune --prod

FROM ${NODE_IMAGE} AS run
ENV NODE_ENV=production
RUN addgroup -g 10001 app && adduser -u 10001 -G app -S -H -s /sbin/nologin app
WORKDIR /app
COPY --from=build --chown=10001:10001 /repo ./
USER 10001:10001
CMD ["node", "workers/ai/dist/index.js"]
