-- 0002 검증: 코드 인증 · 하루 상한 후 기록 유지 · 보류 출석 · 오류 코드 · 사람 수 기준 숨김 · 보류 결정 권한
-- test_smoke와 겹치지 않게 별도 기관(a2)·사용자(5555…)·기기 ID를 쓴다.
\set ON_ERROR_STOP 1

-- 준비: 기관 a2 · 장소 · 게시 행사(1단계, 300P) 스팟 2개 · 미게시 행사 스팟 1개
insert into orgs (id,name,kind,region) values ('00000000-0000-0000-0000-0000000002a2','[테스트] 기관','youth_center','서울 [테스트]');
insert into venues (id,org_id,name,lat,lng) values ('00000000-0000-0000-0000-0000000002c1','00000000-0000-0000-0000-0000000002a2','[테스트 장소]',37.5600,126.9700);
insert into events (id,org_id,venue_id,title,kind,stage,is_ongoing,reward_points,status,published_at) values
 ('00000000-0000-0000-0000-0000000002d1','00000000-0000-0000-0000-0000000002a2','00000000-0000-0000-0000-0000000002c1','[테스트 전시]','exhibition',1,true,300,'published',now()),
 ('00000000-0000-0000-0000-0000000002d2','00000000-0000-0000-0000-0000000002a2','00000000-0000-0000-0000-0000000002c1','[미게시 행사]','exhibition',1,true,300,'draft',null);
insert into qr_sites (id,event_id,label,lat,lng) values
 ('00000000-0000-0000-0000-0000000002e1','00000000-0000-0000-0000-0000000002d1','입구 1',37.5600,126.9700),
 ('00000000-0000-0000-0000-0000000002e2','00000000-0000-0000-0000-0000000002d1','입구 2',37.5600,126.9700),
 ('00000000-0000-0000-0000-0000000002e3','00000000-0000-0000-0000-0000000002d2','미게시 입구',37.5600,126.9700);

insert into auth.users values
 ('55555555-0000-0000-0000-000000000001'), ('55555555-0000-0000-0000-000000000002'), ('55555555-0000-0000-0000-000000000003'),
 ('55555555-0000-0000-0000-000000000004'), ('55555555-0000-0000-0000-000000000005'), ('55555555-0000-0000-0000-000000000006'),
 ('55555555-0000-0000-0000-0000000000a1'), ('55555555-0000-0000-0000-0000000000a2');
insert into profiles (id,nickname,age_band,provider,org_id) values
 ('55555555-0000-0000-0000-000000000001','t1','25-29','kakao','00000000-0000-0000-0000-0000000002a2'),
 ('55555555-0000-0000-0000-000000000002','t2','25-29','kakao','00000000-0000-0000-0000-0000000002a2'),
 ('55555555-0000-0000-0000-000000000003','t3','25-29','kakao','00000000-0000-0000-0000-0000000002a2'),
 ('55555555-0000-0000-0000-000000000004','t4','25-29','kakao','00000000-0000-0000-0000-0000000002a2'),
 ('55555555-0000-0000-0000-000000000005','t5','25-29','kakao','00000000-0000-0000-0000-0000000002a2'),
 ('55555555-0000-0000-0000-000000000006','t6','25-29','kakao','00000000-0000-0000-0000-0000000002a2');
insert into org_members values
 ('00000000-0000-0000-0000-0000000002a2','55555555-0000-0000-0000-0000000000a1','admin'),
 ('00000000-0000-0000-0000-0000000002a2','55555555-0000-0000-0000-0000000000a2','viewer');

-- 1) 코드 인증: 위치 없이 성공, method='code', 300 + 첫 방문 500
do $$ declare r record; c checkins%rowtype; begin
  select * into r from do_checkin_code('55555555-0000-0000-0000-000000000001','00000000-0000-0000-0000-0000000002e1',
                                       floor(extract(epoch from now())/60)::bigint, 'dev-t1');
  select * into c from checkins where id = r.checkin_id;
  if r.status <> 'ok' or r.points <> 800 then raise exception 'code checkin: % %', r.status, r.points; end if;
  if c.method <> 'code' or c.distance_m is not null or c.lat is not null then raise exception 'code checkin row wrong'; end if;
  -- 같은 사용자의 QR 인증은 method='qr', 첫 방문 보너스 없음
  select * into r from do_checkin('55555555-0000-0000-0000-000000000001','00000000-0000-0000-0000-0000000002e2',
                                  floor(extract(epoch from now())/60)::bigint, 37.5601, 126.9701, 'dev-t1');
  if r.points <> 300 or (select method from checkins where id = r.checkin_id) <> 'qr' then raise exception 'qr checkin wrong'; end if;
  -- 코드 인증도 만료 단계는 P0003
  begin
    perform do_checkin_code('55555555-0000-0000-0000-000000000002','00000000-0000-0000-0000-0000000002e1',
                            floor(extract(epoch from now())/60)::bigint - 5, 'dev-t2');
    raise exception 'expired code allowed';
  exception when sqlstate 'P0003' then null;
  end;
  raise notice 'code checkin: ok';
end $$;

-- 2) 하루 상한 도달 후: 인증·출석·소감·설문은 남고 적립 0
do $$ declare r record; n int; v_before int; begin
  perform award_points('55555555-0000-0000-0000-000000000002', 3000, 'participation', 'test', 'cap', 'cap0002:t2');
  select balance into v_before from point_balances where user_id = '55555555-0000-0000-0000-000000000002';
  select * into r from do_checkin('55555555-0000-0000-0000-000000000002','00000000-0000-0000-0000-0000000002e1',
                                  floor(extract(epoch from now())/60)::bigint, 37.5600, 126.9700, 'dev-t2');
  if r.status <> 'ok' or r.points <> 0 then raise exception 'capped checkin: % %', r.status, r.points; end if;
  if not exists (select 1 from checkins where id = r.checkin_id) then raise exception 'capped checkin not recorded'; end if;
  n := stamp_attendance('55555555-0000-0000-0000-000000000002');
  if n <> 1 or not exists (select 1 from attendance where user_id = '55555555-0000-0000-0000-000000000002') then
    raise exception 'capped attendance not recorded';
  end if;
  perform submit_feedback('55555555-0000-0000-0000-000000000002', r.checkin_id, 'good', null);
  if not exists (select 1 from feedback where checkin_id = r.checkin_id) then raise exception 'capped feedback not recorded'; end if;
  n := complete_survey('55555555-0000-0000-0000-000000000002', 'mbti');
  if n <> 0
     or not exists (select 1 from survey_completions where user_id = '55555555-0000-0000-0000-000000000002' and survey_code = 'mbti') then
    raise exception 'capped survey wrong';
  end if;
  if (select balance from point_balances where user_id = '55555555-0000-0000-0000-000000000002') <> v_before then
    raise exception 'points awarded over cap';
  end if;
  raise notice 'daily cap keeps records: ok';
end $$;

-- 3) 같은 기기 3계정 → 셋째 보류. 보류 인증으로도 출석 도장, hold +50 (두 번째 도장은 막힘)
do $$ declare r record; v_amt int; begin
  perform do_checkin('55555555-0000-0000-0000-000000000003','00000000-0000-0000-0000-0000000002e1',
                     floor(extract(epoch from now())/60)::bigint, 37.5600, 126.9700, 'dev-shared-0002');
  perform do_checkin('55555555-0000-0000-0000-000000000004','00000000-0000-0000-0000-0000000002e1',
                     floor(extract(epoch from now())/60)::bigint, 37.5600, 126.9700, 'dev-shared-0002');
  select * into r from do_checkin('55555555-0000-0000-0000-000000000005','00000000-0000-0000-0000-0000000002e1',
                                  floor(extract(epoch from now())/60)::bigint, 37.5600, 126.9700, 'dev-shared-0002');
  if r.status <> 'held' or r.points <> 0 then raise exception 'expected held: % %', r.status, r.points; end if;
  select amount into v_amt from point_holds where checkin_id = r.checkin_id;
  if v_amt <> 800 then raise exception 'hold amount %', v_amt; end if;
  perform stamp_attendance('55555555-0000-0000-0000-000000000005');
  if (select amount from point_holds where checkin_id = r.checkin_id) <> 850 then raise exception 'hold +50 missing'; end if;
  if exists (select 1 from points_ledger where user_id = '55555555-0000-0000-0000-000000000005') then
    raise exception 'held attendance awarded directly';
  end if;
  begin
    perform stamp_attendance('55555555-0000-0000-0000-000000000005');
    raise exception 'double attendance allowed';
  exception when unique_violation then null;
  end;
  if (select amount from point_holds where checkin_id = r.checkin_id) <> 850 then raise exception 'hold added twice'; end if;
  raise notice 'held attendance: ok';
end $$;

-- 4) 오류 코드
do $$ begin
  begin
    perform do_checkin_code('55555555-0000-0000-0000-000000000006','00000000-0000-0000-0000-0000000002e3',
                            floor(extract(epoch from now())/60)::bigint, 'dev-t6');
    raise exception 'draft event allowed';
  exception when sqlstate 'P0006' then if sqlerrm <> 'event not open' then raise; end if;
  end;
  begin
    perform do_checkin('55555555-0000-0000-0000-000000000006','00000000-0000-0000-0000-00000000ffff',
                       floor(extract(epoch from now())/60)::bigint, 37.56, 126.97, 'dev-t6');
    raise exception 'unknown site allowed';
  exception when sqlstate 'P0007' then if sqlerrm <> 'unknown qr site' then raise; end if;
  end;
  begin
    perform submit_feedback('55555555-0000-0000-0000-000000000006','00000000-0000-0000-0000-00000000ffff','good',null);
    raise exception 'missing checkin allowed';
  exception when sqlstate 'P0008' then if sqlerrm <> 'checkin not found' then raise; end if;
  end;
  begin
    perform redeem_coupon('55555555-0000-0000-0000-000000000006','00000000-0000-0000-0000-00000000ffff');
    raise exception 'missing coupon allowed';
  exception when sqlstate 'P0009' then null;
  end;
  perform set_config('request.jwt.claim.sub', '55555555-0000-0000-0000-0000000000a1', false);
  begin
    perform decide_hold('00000000-0000-0000-0000-00000000ffff', true);
    raise exception 'missing hold allowed';
  exception when sqlstate 'P0008' then if sqlerrm <> 'hold not found' then raise; end if;
  end;
  perform set_config('request.jwt.claim.sub', '', false);
  raise notice 'error codes: ok';
end $$;

-- 5) v_org_stage_checkins: 정상 인증 5건(1번 사용자 2건)이어도 사람 4명이면 숨김, 5명이 되면 보임
do $$ declare r record; begin
  perform set_config('request.jwt.claim.sub', '55555555-0000-0000-0000-0000000000a1', false);
  select * into r from v_org_stage_checkins where org_id = '00000000-0000-0000-0000-0000000002a2';
  if r.checkins is not null or r.participants is not null then raise exception 'k-anon by people failed: %', r; end if;
  perform do_checkin_code('55555555-0000-0000-0000-000000000006','00000000-0000-0000-0000-0000000002e1',
                          floor(extract(epoch from now())/60)::bigint, 'dev-t6');
  select * into r from v_org_stage_checkins where org_id = '00000000-0000-0000-0000-0000000002a2';
  if r.checkins <> 6 or r.participants <> 5 then raise exception 'stage view after 5 people: %', r; end if;
  -- 보류 목록 · 최근 원장 뷰: 자기 기관만, 사람 식별 열 없음
  if (select count(*) from v_org_holds) <> 1 then raise exception 'v_org_holds count'; end if;
  if exists (select 1 from information_schema.columns where table_name = 'v_org_holds' and column_name = 'user_id') then
    raise exception 'v_org_holds exposes user_id';
  end if;
  if exists (select 1 from v_org_ledger_recent where org_id <> '00000000-0000-0000-0000-0000000002a2' or user_tag !~ '^U-[0-9A-F]{4}$') then
    raise exception 'v_org_ledger_recent scope/tag wrong';
  end if;
  perform set_config('request.jwt.claim.sub', '', false);
  raise notice 'org views: ok';
end $$;

-- 6) RLS · 열 권한 · decide_hold 역할
insert into org_budgets (org_id, source, amount_won, period) values ('00000000-0000-0000-0000-0000000002a2','org_fund',1000000,'2026-12-01');
insert into kiosk_devices (org_id, label, token_hash) values ('00000000-0000-0000-0000-0000000002a2','[입구 태블릿]','hash-0002');
update partners set pin_hash = 'pin-hash' where id = '00000000-0000-0000-0000-0000000000f1';
set role authenticated;
do $$ declare v_hold uuid; begin
  perform set_config('request.jwt.claim.sub', '55555555-0000-0000-0000-0000000000a2', false);
  select id into v_hold from v_org_holds limit 1;
  begin
    perform decide_hold(v_hold, true);
    raise exception 'viewer decided hold';
  exception when sqlstate 'P0010' then null;
  end;
  if (select count(*) from org_budgets) <> 1 or (select count(*) from kiosk_devices) <> 1 then
    raise exception 'operator cannot read own org rows';
  end if;
  begin
    perform token_hash from kiosk_devices;
    raise exception 'token_hash readable';
  exception when insufficient_privilege then null;
  end;
  begin
    perform pin_hash from partners;
    raise exception 'pin_hash readable';
  exception when insufficient_privilege then null;
  end;
  -- 청년은 기관 테이블·보류 뷰에서 0행
  perform set_config('request.jwt.claim.sub', '55555555-0000-0000-0000-000000000001', false);
  if (select count(*) from org_budgets) <> 0 or (select count(*) from kiosk_devices) <> 0 or (select count(*) from v_org_holds) <> 0 then
    raise exception 'youth sees org rows';
  end if;
  -- admin은 결정 가능, 적립은 보류액(850) 그대로
  perform set_config('request.jwt.claim.sub', '55555555-0000-0000-0000-0000000000a1', false);
  perform decide_hold(v_hold, true);
  perform set_config('request.jwt.claim.sub', '', false);
  raise notice 'roles and column privileges: ok';
end $$;
reset role;
do $$ begin
  if (select amount from points_ledger where user_id = '55555555-0000-0000-0000-000000000005' and reason = 'hold_release') <> 850 then
    raise exception 'release amount wrong';
  end if;
  raise notice 'hold release: ok';
end $$;
select set_config('request.jwt.claim.sub', '', false);
