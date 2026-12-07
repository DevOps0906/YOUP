#!/usr/bin/env bash
# 빈 Postgres 16 + pgvector에 마이그레이션 전체 → 시드 → SQL 테스트. 끝나면 테스트 컨테이너·볼륨 삭제.
# 개발용 db(프로젝트 youp)와 분리된 compose 프로젝트(youp-dbtest)를 쓴다.
set -euo pipefail
cd "$(dirname "$0")/.."

export POSTGRES_PASSWORD="${POSTGRES_PASSWORD:-dbtest-$RANDOM$RANDOM}"
export DB_PORT="${DBTEST_PORT:-54339}"
dc() { docker compose -p youp-dbtest -f compose.yml --profile db "$@"; }
trap 'dc down -v --remove-orphans >/dev/null 2>&1 || true' EXIT

dc up -d --wait db
run() { echo "▶ $1"; dc exec -T db psql -q -U postgres -d youp -v ON_ERROR_STOP=1 -f "/youp-db/$1"; }

run tests/test_prelude.sql
for f in $(cd ../../packages/db && ls supabase/migrations/*.sql | sort); do run "$f"; done
run supabase/seed.sql
for f in $(cd ../../packages/db && ls tests/test_*.sql | grep -v test_prelude.sql | sort); do run "$f"; done
echo "✅ DB 테스트 통과"
