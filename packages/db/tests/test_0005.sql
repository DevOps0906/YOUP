-- 0005 검증: submit_report 권한 · 월 검증 · L2 감사 기록
\set ON_ERROR_STOP 1

do $$
declare v_org uuid := '00000000-0000-0000-0000-0000000000a1'; v_op uuid := gen_random_uuid(); v_youth uuid := gen_random_uuid();
        v_month date := date_trunc('month', seoul_today())::date; v_rows int;
begin
  insert into auth.users values (v_op), (v_youth);
  insert into org_members values (v_org, v_op, 'manager');

  -- 기관 소속 아닌 사람은 거부
  perform set_config('request.jwt.claim.sub', v_youth::text, true);
  begin perform submit_report(v_org, v_month); raise exception 'non-member submitted';
  exception when sqlstate 'P0010' then null; end;

  -- 잘못된 달(1일 아님 · 미래 달) 거부
  perform set_config('request.jwt.claim.sub', v_op::text, true);
  begin perform submit_report(v_org, v_month + 1); raise exception 'mid-month accepted';
  exception when sqlstate '22023' then null; end;
  begin perform submit_report(v_org, (v_month + interval '1 month')::date); raise exception 'future month accepted';
  exception when sqlstate '22023' then null; end;

  -- 정상 제출 → L2 감사 기록 1건
  perform submit_report(v_org, v_month);
  select count(*) into v_rows from audit_log
   where org_id = v_org and actor_id = v_op::text and level = 'L2' and action = 'report.submit'
     and target_id = to_char(v_month, 'YYYY-MM') and result = 'approved';
  if v_rows <> 1 then raise exception 'expected 1 audit row, got %', v_rows; end if;

  delete from org_members where user_id = v_op;
  raise notice 'submit_report: ok';
end $$;

-- 권한: anon은 실행 불가, authenticated는 가능(함수 안에서 역할 확인)
do $$ begin
  if has_function_privilege('anon', 'submit_report(uuid,date)', 'execute') then raise exception 'anon can execute submit_report'; end if;
  if not has_function_privilege('authenticated', 'submit_report(uuid,date)', 'execute') then raise exception 'authenticated cannot execute submit_report'; end if;
  raise notice 'submit_report privileges: ok';
end $$;
