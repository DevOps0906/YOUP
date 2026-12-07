-- 출처: supabase/supabase docker/volumes/db/realtime.sql (Apache-2.0, 커밋 9140cc7) — 수정 없이 사용
\set pguser `echo "$POSTGRES_USER"`

create schema if not exists _realtime;
alter schema _realtime owner to :pguser;
