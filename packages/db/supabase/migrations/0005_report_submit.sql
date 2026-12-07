-- 0005: 명세 12 수용 기준 2 — ‘승인하고 기관에 제출’ = 운영자 L2 승인 기록(감사 로그) 남기기
-- 권한 확인은 함수 안에서(기관 admin·manager만). 제출 기록은 감사 로그에만 남고 고칠 수 없다.

create function submit_report(p_org uuid, p_month date) returns timestamptz
language plpgsql security definer set search_path = public as $$
declare v_at timestamptz := now();
begin
  if not exists (select 1 from org_members where org_id = p_org and user_id = auth.uid() and role in ('admin','manager')) then
    raise exception 'not allowed' using errcode = 'P0010';
  end if;
  if p_month is null or p_month <> date_trunc('month', p_month)::date or p_month > date_trunc('month', seoul_today())::date then
    raise exception 'invalid report month' using errcode = '22023';
  end if;
  perform write_audit(p_org, 'operator', auth.uid()::text, 'L2', 'report.submit', 'report', to_char(p_month, 'YYYY-MM'),
                      'approved', jsonb_build_object('month', to_char(p_month, 'YYYY-MM')));
  return v_at;
end $$;

revoke execute on function submit_report(uuid, date) from public, anon;
grant execute on function submit_report(uuid, date) to authenticated, service_role;
