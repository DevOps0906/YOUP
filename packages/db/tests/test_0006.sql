-- 0006 검증: pgcrypto를 쓰는 security definer 함수는 search_path에 extensions를 포함한다(실제 Supabase 호환)
\set ON_ERROR_STOP 1

do $$ declare r record; begin
  for r in
    select p.oid::regprocedure::text as sig, coalesce(array_to_string(p.proconfig, ','), '') as cfg
      from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public' and p.prosecdef and p.prosrc like '%gen_random_bytes%'
  loop
    if r.cfg not like '%extensions%' then raise exception '% search_path lacks extensions: %', r.sig, r.cfg; end if;
  end loop;
  raise notice 'pgcrypto functions search_path: ok';
end $$;
