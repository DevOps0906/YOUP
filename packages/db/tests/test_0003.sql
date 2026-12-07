-- 0003 검증: 함수 실행 권한 · 원장 뷰 태그 제거 · 쿠폰 교환 멱등 키
\set ON_ERROR_STOP 1

-- 1) public 스키마의 security definer 함수는 허용 목록 외에는 anon·authenticated가 실행 못 한다.
--    (Supabase 기본 권한으로 새 함수가 생겨도 이 목록 비교가 새 함수를 잡아낸다)
do $$ declare r record; begin
  for r in
    select p.oid, p.oid::regprocedure::text as sig, p.proname
      from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public' and p.prosecdef
  loop
    if r.proname in ('decide_hold','decide_proposal','submit_report','my_org_ids') then
      if not has_function_privilege('authenticated', r.oid, 'execute') then raise exception 'authenticated lost %', r.sig; end if;
    else
      if has_function_privilege('authenticated', r.oid, 'execute') then raise exception 'authenticated can execute %', r.sig; end if;
      if has_function_privilege('anon', r.oid, 'execute') then raise exception 'anon can execute %', r.sig; end if;
    end if;
  end loop;
  if has_function_privilege('anon', 'decide_hold(uuid,boolean)', 'execute') then raise exception 'anon can decide_hold'; end if;
  raise notice 'secdef function privileges: ok';
end $$;

-- 서버 전용 함수는 service_role이 실행, 내부 헬퍼는 아무도 직접 실행 못 함
do $$ declare f text; begin
  foreach f in array array[
    'award_points(uuid,int,ledger_reason,text,text,text)',
    'do_checkin(uuid,uuid,bigint,double precision,double precision,text)',
    'do_checkin_code(uuid,uuid,bigint,text)',
    'stamp_attendance(uuid)', 'grant_weekly_bonus(date)',
    'submit_feedback(uuid,uuid,feedback_choice,text)', 'complete_survey(uuid,text)',
    'redeem_coupon(uuid,uuid)', 'redeem_coupon(uuid,uuid,text)', 'candidate_events(uuid,date,int)',
    'write_audit(uuid,actor_type,text,permission_level,text,text,text,text,jsonb)',
    'decide_hold(uuid,boolean)', 'decide_proposal(bigint,boolean)']
  loop
    if not has_function_privilege('service_role', f, 'execute') then raise exception 'service_role cannot execute %', f; end if;
  end loop;
  foreach f in array array[
    'try_award_points(uuid,int,ledger_reason,text,text,text)',
    'checkin_core(uuid,uuid,bigint,double precision,double precision,text,text)']
  loop
    if has_function_privilege('service_role', f, 'execute') or has_function_privilege('authenticated', f, 'execute')
       or has_function_privilege('anon', f, 'execute') then raise exception 'internal helper executable: %', f; end if;
  end loop;
  raise notice 'service_role privileges: ok';
end $$;

-- authenticated로 실제 호출하면 거부
set role authenticated;
do $$ begin
  perform award_points('66666666-0000-0000-0000-000000000001', 100, 'adjust', 'test', 'x', 'x0003');
  raise exception 'authenticated called award_points';
exception when insufficient_privilege then raise notice 'award_points denied: ok';
end $$;
reset role;

-- 2) v_org_ledger_recent에 사용자 태그·user_id 없음
do $$ begin
  if exists (select 1 from information_schema.columns
              where table_schema = 'public' and table_name = 'v_org_ledger_recent' and column_name in ('user_tag','user_id')) then
    raise exception 'v_org_ledger_recent exposes user';
  end if;
  if not has_table_privilege('authenticated', 'v_org_ledger_recent', 'select') then raise exception 'ledger view grant lost'; end if;
end $$;

-- 3) 쿠폰 교환 멱등: 같은 key 두 번 → 같은 code, 차감 1번. 다른 key → 새 쿠폰.
insert into auth.users values ('66666666-0000-0000-0000-000000000001'), ('66666666-0000-0000-0000-000000000002');
insert into profiles (id,nickname,age_band,provider) values
 ('66666666-0000-0000-0000-000000000001','r1','25-29','kakao'),
 ('66666666-0000-0000-0000-000000000002','r2','25-29','kakao');
do $$ declare c1 text; c2 text; c3 text; c4 text; begin
  perform award_points('66666666-0000-0000-0000-000000000001', 7000, 'adjust', 'test', 'topup', 'topup0003:r1');
  perform award_points('66666666-0000-0000-0000-000000000002', 3000, 'adjust', 'test', 'topup', 'topup0003:r2');
  c1 := redeem_coupon('66666666-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000000f2', 'key-0003-aaaa');
  c2 := redeem_coupon('66666666-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000000f2', 'key-0003-aaaa');
  if c1 is null or c1 <> c2 then raise exception 'same key gave different code: % %', c1, c2; end if;
  if (select balance from point_balances where user_id = '66666666-0000-0000-0000-000000000001') <> 4000 then
    raise exception 'charged twice';
  end if;
  if (select count(*) from coupon_issues where user_id = '66666666-0000-0000-0000-000000000001') <> 1 then
    raise exception 'issued twice';
  end if;
  -- 다른 key → 새 쿠폰, 같은 key를 다른 쿠폰에 다시 쓰면 거부
  c3 := redeem_coupon('66666666-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000000f2', 'key-0003-bbbb');
  if c3 = c1 or (select balance from point_balances where user_id = '66666666-0000-0000-0000-000000000001') <> 1000 then
    raise exception 'new key wrong';
  end if;
  begin
    perform redeem_coupon('66666666-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000ffff', 'key-0003-aaaa');
    raise exception 'key reuse for other coupon allowed';
  exception when sqlstate '22023' then null;
  end;
  -- 다른 사용자가 같은 key를 써도 남의 쿠폰을 받지 않는다
  c4 := redeem_coupon('66666666-0000-0000-0000-000000000002', '00000000-0000-0000-0000-0000000000f2', 'key-0003-aaaa');
  if c4 = c1 or (select balance from point_balances where user_id = '66666666-0000-0000-0000-000000000002') <> 0 then
    raise exception 'key leaked across users';
  end if;
  -- 잔액 = 원장 합계
  if exists (select 1 from point_balances b where b.user_id in ('66666666-0000-0000-0000-000000000001','66666666-0000-0000-0000-000000000002')
               and b.balance <> (select sum(amount) from points_ledger l where l.user_id = b.user_id)) then
    raise exception 'balance mismatch';
  end if;
  begin
    perform redeem_coupon('66666666-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000000f2', 'short');
    raise exception 'short key allowed';
  exception when sqlstate '22023' then null;
  end;
  raise notice 'idempotent redeem: ok';
end $$;
