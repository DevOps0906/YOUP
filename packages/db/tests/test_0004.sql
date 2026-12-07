-- 0004 검증: 실시간 알림 트리거 존재 · 권한 · 트리거가 쓰기를 막지 않음
-- (알림이 실제로 전달되는지는 apps/api live.integration 테스트가 PGlite LISTEN으로 확인)
\set ON_ERROR_STOP 1

do $$ declare t text; begin
  foreach t in array array['org_live_counters_notify', 'agent_proposals_notify', 'point_holds_notify'] loop
    if not exists (select 1 from pg_trigger where tgname = t and not tgisinternal) then
      raise exception 'trigger % missing', t;
    end if;
  end loop;
  raise notice 'live triggers: ok';
end $$;

-- 트리거 함수는 security definer가 아니고, anon·authenticated가 직접 실행할 수 없다
do $$ declare f text; begin
  foreach f in array array['notify_org_live_counter()', 'notify_org_live_proposal()', 'notify_org_live_hold()'] loop
    if (select prosecdef from pg_proc where oid = f::regprocedure) then raise exception '% is security definer', f; end if;
    if has_function_privilege('anon', f, 'execute') then raise exception 'anon can execute %', f; end if;
    if has_function_privilege('authenticated', f, 'execute') then raise exception 'authenticated can execute %', f; end if;
  end loop;
  raise notice 'live trigger privileges: ok';
end $$;

-- 트리거가 걸려도 카운터 증가(do_checkin과 같은 upsert)는 그대로 된다
do $$ declare v_org uuid; v_before int; v_after int; begin
  select id into v_org from orgs order by created_at limit 1;
  if v_org is null then raise notice 'no org in seed: skip upsert check'; return; end if;
  select coalesce((select value from org_live_counters where org_id = v_org and metric = 'test_live' and day = seoul_today()), 0) into v_before;
  insert into org_live_counters (org_id, metric, day, value) values (v_org, 'test_live', seoul_today(), 1)
  on conflict (org_id, metric, day) do update set value = org_live_counters.value + 1, updated_at = now();
  select value into v_after from org_live_counters where org_id = v_org and metric = 'test_live' and day = seoul_today();
  if v_after <> v_before + 1 then raise exception 'counter upsert broken: % -> %', v_before, v_after; end if;
  delete from org_live_counters where org_id = v_org and metric = 'test_live';
  raise notice 'counter upsert with trigger: ok';
end $$;
