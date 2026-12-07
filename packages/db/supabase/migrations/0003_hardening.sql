-- =====================================================================
-- 0003 보안 보강 (보안 리뷰 · 알려진 문제)
--   1) Supabase 이미지는 새 함수 실행권을 anon·authenticated에 기본으로 준다
--      → 서버 전용 함수는 public·anon·authenticated에서 명시적으로 회수, service_role만 실행
--   2) v_org_ledger_recent의 user_tag(솔트 없는 md5) 제거 — 표시 태그는 api가 HMAC로 만든다
--   3) redeem_coupon 멱등 키 버전 추가 (중복 요청 시 쿠폰 2장 방지)
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. 쿠폰 교환 멱등 키
-- ---------------------------------------------------------------------
alter table coupon_issues add column idempotency_key text;
alter table coupon_issues add constraint coupon_issues_user_key_unique unique (user_id, idempotency_key);
comment on column coupon_issues.idempotency_key is '교환 요청 멱등 키 (사용자별 유일, null = 0003 이전 2-인자 교환)';

-- 같은 사용자·같은 key면 처음 발급한 code를 그대로 돌려준다. 차감도 한 번만.
create function redeem_coupon(p_user uuid, p_coupon uuid, p_key text) returns text
language plpgsql security definer set search_path = public as $$
declare c coupons%rowtype; v_code text; v_coupon uuid; v_ledger bigint;
begin
  if p_key is null or char_length(p_key) not between 8 and 128 then
    raise exception 'invalid idempotency key' using errcode = '22023';
  end if;
  -- 같은 key 동시 요청은 여기서 줄 세운다
  perform pg_advisory_xact_lock(hashtextextended('redeem:' || p_user || ':' || p_key, 0));

  select code, coupon_id into v_code, v_coupon from coupon_issues where user_id = p_user and idempotency_key = p_key;
  if found then
    if v_coupon <> p_coupon then raise exception 'idempotency key reused' using errcode = '22023'; end if;
    return v_code;
  end if;

  select * into c from coupons where id = p_coupon and active;
  if not found then raise exception 'coupon not available' using errcode = 'P0009'; end if;
  v_code := 'YP-' || upper(substr(encode(gen_random_bytes(6), 'hex'), 1, 4)) || '-' || upper(substr(encode(gen_random_bytes(6), 'hex'), 1, 4));
  v_ledger := award_points(p_user, -c.cost_points, 'coupon_redeem', 'coupon', p_coupon::text, 'redeem:' || p_user || ':' || p_key);
  insert into coupon_issues (coupon_id, user_id, code, ledger_id, expires_at, idempotency_key)
  values (p_coupon, p_user, v_code, v_ledger, now() + make_interval(days => c.valid_days), p_key);
  return v_code;
end $$;

comment on function redeem_coupon(uuid, uuid) is '사용 중단: 멱등 키가 없어 중복 요청 시 2장 발급. redeem_coupon(uuid, uuid, text)를 쓴다';
comment on function redeem_coupon(uuid, uuid, text) is '쿠폰 교환 (멱등 키). 같은 사용자·같은 key면 기존 code 반환';

-- ---------------------------------------------------------------------
-- 2. 원장 뷰: 사용자 태그 제거
-- ---------------------------------------------------------------------
drop view v_org_ledger_recent;
create view v_org_ledger_recent as
select l.id, l.amount, l.reason, l.created_at, p.org_id
  from points_ledger l join profiles p on p.id = l.user_id
 where p.org_id in (select my_org_ids()) and l.created_at > now() - interval '90 days';
grant select on v_org_ledger_recent to authenticated, service_role;

-- ---------------------------------------------------------------------
-- 3. 함수 실행 권한
-- ---------------------------------------------------------------------
-- 서버(service_role) 전용
revoke execute on function
  award_points(uuid,int,ledger_reason,text,text,text),
  do_checkin(uuid,uuid,bigint,double precision,double precision,text),
  do_checkin_code(uuid,uuid,bigint,text),
  stamp_attendance(uuid),
  grant_weekly_bonus(date),
  submit_feedback(uuid,uuid,feedback_choice,text),
  complete_survey(uuid,text),
  redeem_coupon(uuid,uuid),
  redeem_coupon(uuid,uuid,text),
  candidate_events(uuid,date,int),
  write_audit(uuid,actor_type,text,permission_level,text,text,text,text,jsonb)
  from public, anon, authenticated;
grant execute on function
  award_points(uuid,int,ledger_reason,text,text,text),
  do_checkin(uuid,uuid,bigint,double precision,double precision,text),
  do_checkin_code(uuid,uuid,bigint,text),
  stamp_attendance(uuid),
  grant_weekly_bonus(date),
  submit_feedback(uuid,uuid,feedback_choice,text),
  complete_survey(uuid,text),
  redeem_coupon(uuid,uuid),
  redeem_coupon(uuid,uuid,text),
  candidate_events(uuid,date,int),
  write_audit(uuid,actor_type,text,permission_level,text,text,text,text,jsonb)
  to service_role;

-- 내부 헬퍼: 다른 security definer 함수 안에서만 쓴다 (누구에게도 직접 실행권 없음)
revoke execute on function
  try_award_points(uuid,int,ledger_reason,text,text,text),
  checkin_core(uuid,uuid,bigint,double precision,double precision,text,text)
  from public, anon, authenticated, service_role;

-- 운영자용(decide_hold · decide_proposal)은 authenticated 유지, 함수 안에서 기관·역할 확인.
-- anon에게는 필요 없으므로 회수한다.
revoke execute on function decide_hold(uuid,boolean), decide_proposal(bigint,boolean) from public, anon;
grant execute on function decide_hold(uuid,boolean), decide_proposal(bigint,boolean) to authenticated, service_role;
