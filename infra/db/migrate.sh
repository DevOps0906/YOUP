#!/bin/sh
# packages/db/supabase/migrations/*.sql 중 아직 적용하지 않은 파일만 순서대로 적용한다.
# 적용 기록: youp_meta.schema_migrations (public이 아니라 API로 노출되지 않는다)
# 실행: docker compose --env-file env/.env --profile tools run --rm migrate
set -eu

psql -v ON_ERROR_STOP=1 -q <<'SQL'
set client_min_messages = warning;
create schema if not exists youp_meta;
revoke all on schema youp_meta from public;
create table if not exists youp_meta.schema_migrations (
  name       text primary key,
  applied_at timestamptz not null default now()
);
SQL

applied=0
for f in "${MIGRATIONS_DIR:-/migrations}"/*.sql; do
  [ -e "$f" ] || continue
  name=$(basename "$f")
  done_already=$(echo "select 1 from youp_meta.schema_migrations where name = :'name';" | psql -tA -v name="$name" -f -)
  if [ "$done_already" = "1" ]; then
    echo "· 건너뜀  $name (이미 적용)"
    continue
  fi
  echo "▶ 적용    $name"
  # 파일과 기록을 한 트랜잭션으로: 실패하면 둘 다 되돌린다
  psql -v ON_ERROR_STOP=1 -v name="$name" -v file="$f" --single-transaction -q -f - <<'SQL'
\i :file
insert into youp_meta.schema_migrations(name) values (:'name');
SQL
  applied=$((applied + 1))
done
echo "✅ 완료 — 새로 적용 ${applied}개"
