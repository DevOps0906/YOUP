-- 출처: supabase/supabase docker/volumes/db/roles.sql (Apache-2.0, 커밋 9140cc7)
-- YOUP 변경: Edge Functions(webhooks.sql)·Storage를 쓰지 않아 supabase_functions_admin 등이 없을 수 있다
--            → 있는 역할만 비밀번호를 설정한다 (원본은 없는 역할에서 초기화가 실패함).
\set pgpass `echo "$POSTGRES_PASSWORD"`

select set_config('youp.pgpass', :'pgpass', false);

do $$
declare r text;
begin
  foreach r in array array['authenticator', 'pgbouncer', 'supabase_auth_admin', 'supabase_functions_admin', 'supabase_storage_admin'] loop
    if exists (select 1 from pg_roles where rolname = r) then
      execute format('alter user %I with password %L', r, current_setting('youp.pgpass'));
    end if;
  end loop;
end $$;

select set_config('youp.pgpass', '', false);
