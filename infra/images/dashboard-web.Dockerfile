# syntax=docker/dockerfile:1
# YOUP dashboard-web (apps/console 정적 빌드를 서빙) — 빌드 컨텍스트: 저장소 루트
# 전제: apps/console/next.config.ts 에 output: 'export' → apps/console/out
ARG NODE_IMAGE=node:24-alpine
ARG CADDY_IMAGE=caddy:2.11-alpine

FROM ${NODE_IMAGE} AS base
RUN corepack enable
WORKDIR /repo

FROM base AS pruned
COPY . .
RUN pnpm dlx turbo@2.11 prune @youp/console --docker

FROM base AS build
# 공개 값만 받는다(빌드 결과에 그대로 박힌다). service_role·LLM 키를 넘기지 않는다
ARG NEXT_PUBLIC_SUPABASE_URL
ARG NEXT_PUBLIC_SUPABASE_ANON_KEY
ENV NEXT_PUBLIC_SUPABASE_URL=${NEXT_PUBLIC_SUPABASE_URL} \
    NEXT_PUBLIC_SUPABASE_ANON_KEY=${NEXT_PUBLIC_SUPABASE_ANON_KEY} \
    NEXT_TELEMETRY_DISABLED=1
COPY --from=pruned /repo/out/json/ .
RUN --mount=type=cache,id=pnpm,target=/root/.local/share/pnpm/store pnpm install --frozen-lockfile
COPY --from=pruned /repo/out/full/ .
RUN pnpm turbo run build --filter=@youp/console

FROM ${CADDY_IMAGE} AS run
COPY infra/images/dashboard-web.Caddyfile /etc/caddy/Caddyfile
COPY --from=build /repo/apps/console/out /srv
USER 10001:10001
EXPOSE 8080
