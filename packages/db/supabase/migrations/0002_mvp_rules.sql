-- =====================================================================
-- 0002 MVP 규칙 (ADR 0008 임시 채택 · 기획서 7-1 · 보안 리뷰 2건)
--   1) 현장 6자리 코드 인증(do_checkin_code, checkins.method)
--   2) 하루 상한(P0001)에 닿아도 인증·출석·소감·설문 기록은 남기고 적립만 0
--   3) 보류 인증이어도 출석 도장 → +50은 보류 건에 더함
--   4) 오류 코드 분리: P0006 행사 미개방 · P0007 모르는 스팟 · P0008 대상 없음
--                      P0009 쿠폰 불가 · P0010 권한 없음 · P0011 코드 틀림(api 전용 예약)
--   5) v_org_holds · v_org_ledger_recent · org_budgets · partners PIN · kiosk_devices · point_holds.appealed_at
--   6) v_org_stage_checkins 사람 수 기준 5명 미만 숨김 · decide_hold는 admin·manager만
-- 0001은 고치지 않는다. 함수는 create or replace로 시그니처를 유지한다.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. 컬럼 · 테이블
-- ---------------------------------------------------------------------
alter table checkins add column method text not null default 'qr' check (method in ('qr','code'));
comment on column checkins.method is 'qr = QR + 위치 50m 확인, code = 현장 6자리 코드(위치 확인 생략, ADR 0008)';

alter table point_holds add column appealed_at timestamptz;
comment on column point_holds.appealed_at is '청년이 보류 확인을 요청한 시각 (명세 07)';

alter table partners add column pin_hash text;
alter table partners add column pin_failed_count int not null default 0 check (pin_failed_count >= 0);
alter table partners add column pin_locked_until timestamptz;
comment on column partners.pin_hash is '상점 PIN 해시 (api가 검증, 원문 저장 금지)';
comment on column partners.pin_failed_count is '연속 PIN 실패 횟수 (성공 시 0)';
comment on column partners.pin_locked_until is 'PIN 시도 잠금 해제 시각';

create table org_budgets (                         -- 보상 재원 (명세 12)
  id          uuid primary key default gen_random_uuid(),
  org_id      uuid not null references orgs(id),
  source      text not null check (source in ('org_fund','partner_share','esg')),
  amount_won  int  not null check (amount_won >= 0),
  period      date not null,                       -- 그 달 1일
  note        text,
  created_at  timestamptz not null default now()
);
create index on org_budgets (org_id, period);
comment on table org_budgets is '기관 보상 재원(기관 사업비 · 상점 분담 · ESG). 쓰기는 service_role만, 운영자는 자기 기관 읽기';

create table kiosk_devices (                       -- 현장 QR 화면 기기 (명세 07)
  id            uuid primary key default gen_random_uuid(),
  org_id        uuid not null references orgs(id),
  label         text not null,
  token_hash    text not null unique,              -- 기기 토큰 해시 (원문 저장 금지)
  qr_site_id    uuid references qr_sites(id) on delete cascade,  -- null = 기관 전체 스팟
  active        boolean not null default true,
  created_at    timestamptz not null default now(),
  last_seen_at  timestamptz
);
create index on kiosk_devices (org_id);
create index on kiosk_devices (qr_site_id);
comment on table kiosk_devices is '현장 QR 화면 기기 인증. token_hash는 운영자에게도 보이지 않는다(열 권한)';

alter table org_budgets   enable row level security;
alter table kiosk_devices enable row level security;
create policy org_rows on org_budgets   for select to authenticated using (org_id in (select my_org_ids()));
create policy org_rows on kiosk_devices for select to authenticated using (org_id in (select my_org_ids()));

grant all on org_budgets, kiosk_devices to service_role;
grant select on org_budgets to authenticated;
grant select (id, org_id, label, qr_site_id, active, created_at, last_seen_at) on kiosk_devices to authenticated;

-- partners는 청년에게도 읽히므로(read_all) PIN 열은 열 권한으로 가린다
revoke select, insert, update on partners from authenticated;
grant select (id, org_id, venue_id, name, share_rate, active) on partners to authenticated;

-- ---------------------------------------------------------------------
-- 2. 함수
-- ---------------------------------------------------------------------

-- award_points: 0 금액 오류를 상한(P0001)과 구분 (22023). 나머지는 0001과 같다.
create or replace function award_points(p_user uuid, p_amount int, p_reason ledger_reason,
                                        p_ref_type text, p_ref_id text, p_key text)
returns bigint language plpgsql security definer set search_path = public as $$
declare
  v_bal   int;
  v_today int;
  v_id    bigint;
  v_cap   constant int := 3000;
begin
  if p_amount = 0 then raise exception 'amount must not be zero' using errcode = '22023'; end if;

  select id into v_id from points_ledger where idempotency_key = p_key;
  if found then return v_id; end if;                -- 이미 처리됨

  insert into point_balances (user_id) values (p_user) on conflict do nothing;
  select balance into v_bal from point_balances where user_id = p_user for update;

  if p_amount > 0 and p_reason not in ('adjust','hold_release') then
    select coalesce(sum(amount), 0) into v_today from points_ledger
     where user_id = p_user and local_date = seoul_today() and amount > 0
       and reason not in ('adjust','hold_release');
    if v_today >= v_cap then
      raise exception 'daily cap reached' using errcode = 'P0001';
    end if;
    p_amount := least(p_amount, v_cap - v_today);
  end if;

  if v_bal + p_amount < 0 then
    raise exception 'insufficient points' using errcode = 'P0002';
  end if;

  insert into points_ledger (user_id, amount, reason, ref_type, ref_id, idempotency_key, balance_after, expires_on)
  values (p_user, p_amount, p_reason, p_ref_type, p_ref_id, p_key, v_bal + p_amount,
          case when p_amount > 0 then (seoul_today() + interval '1 year')::date end)
  returning id into v_id;

  update point_balances set balance = v_bal + p_amount, updated_at = now() where user_id = p_user;
  return v_id;
end $$;

-- 상한이면 0을 돌려주고 계속 (기록은 호출한 쪽이 남김). 실제로 원장에 들어간 금액을 돌려준다.
create function try_award_points(p_user uuid, p_amount int, p_reason ledger_reason,
                                 p_ref_type text, p_ref_id text, p_key text)
returns int language plpgsql security definer set search_path = public as $$
declare v_id bigint;
begin
  if p_amount <= 0 then return 0; end if;
  begin
    v_id := award_points(p_user, p_amount, p_reason, p_ref_type, p_ref_id, p_key);
  exception when sqlstate 'P0001' then
    return 0;
  end;
  return (select amount from points_ledger where id = v_id);
end $$;

-- 인증 공통 처리 (do_checkin · do_checkin_code만 부른다)
--   * 토큰 시간 단계 ±1분, 행사 published
--   * qr: 스팟 반경 안 / code: 거리 확인 생략 (코드 HMAC 검증은 api)
--   * 같은 기기 10분 안 다른 계정 2명 이상 → 보류
create function checkin_core(p_user uuid, p_site uuid, p_step bigint, p_lat double precision,
                             p_lng double precision, p_device text, p_method text)
returns table (checkin_id uuid, status checkin_status, points int)
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
declare
  s        qr_sites%rowtype;
  e        events%rowtype;
  v_now    bigint := floor(extract(epoch from now()) / 60);
  v_lat    double precision;
  v_lng    double precision;
  v_dist   int;
  v_others int;
  v_first  boolean;
  v_id     uuid;
  v_pts    int;
  v_got    int := 0;
  v_status checkin_status := 'ok';
begin
  if p_method not in ('qr','code') then raise exception 'unknown checkin method' using errcode = '22023'; end if;
  select * into s from qr_sites where id = p_site and active;
  if not found then raise exception 'unknown qr site' using errcode = 'P0007'; end if;
  if abs(v_now - p_step) > 1 then raise exception 'qr token expired' using errcode = 'P0003'; end if;
  select * into e from events where id = s.event_id and status = 'published';
  if not found then raise exception 'event not open' using errcode = 'P0006'; end if;

  if p_method = 'qr' then
    v_lat := p_lat; v_lng := p_lng;
    v_dist := round(haversine_m(p_lat, p_lng, s.lat, s.lng));
    if v_dist > s.radius_m then raise exception 'out of range: % m', v_dist using errcode = 'P0004'; end if;
  end if;

  select count(distinct c.user_id) into v_others from checkins c
   where c.device_id = p_device and c.user_id <> p_user and c.created_at > now() - interval '10 minutes';
  if v_others >= 2 then v_status := 'held'; end if;

  select not exists (select 1 from checkins c join events ev on ev.id = c.event_id
                      where c.user_id = p_user and ev.venue_id is not distinct from e.venue_id and c.status = 'ok')
    into v_first;

  insert into checkins (user_id, event_id, qr_site_id, token_step, lat, lng, distance_m, device_id, status, method)
  values (p_user, e.id, p_site, p_step, v_lat, v_lng, v_dist, p_device, v_status, p_method)
  returning id into v_id;

  v_pts := e.reward_points + case when v_first then 500 else 0 end;

  if v_status = 'held' then
    insert into point_holds (user_id, checkin_id, amount, rule_code) values (p_user, v_id, v_pts, 'same_device');
    perform write_audit(e.org_id, 'agent', 'fraud_rules', 'L1', 'points.hold', 'checkin', v_id::text, 'held',
                        jsonb_build_object('amount', v_pts, 'rule', 'same_device'));
  else
    v_got := try_award_points(p_user, e.reward_points, 'participation', 'checkin', v_id::text, 'checkin:' || v_id);
    if v_first then
      v_got := v_got + try_award_points(p_user, 500, 'first_visit_bonus', 'checkin', v_id::text, 'first:' || v_id);
    end if;
  end if;

  insert into applications (user_id, event_id, status) values (p_user, e.id, 'attended')
  on conflict (user_id, event_id) do update set status = 'attended', updated_at = now();

  insert into activity_log (user_id, type, event_id, meta)
  values (p_user, 'checkin', e.id, jsonb_build_object('distance_m', v_dist, 'status', v_status, 'method', p_method));

  insert into org_live_counters (org_id, metric, day, value) values (e.org_id, 'checkins_today', seoul_today(), 1)
  on conflict (org_id, metric, day) do update set value = org_live_counters.value + 1, updated_at = now();

  perform write_audit(e.org_id, 'system', 'api', 'L0', 'checkin.create', 'checkin', v_id::text, v_status::text,
                      jsonb_build_object('method', p_method));
  return query select v_id, v_status, v_got;
end $$;

-- QR 참여 인증 (api가 HMAC 토큰 검증 후 호출). points = 실제 적립액(상한이면 0, 보류면 0)
create or replace function do_checkin(p_user uuid, p_site uuid, p_step bigint, p_lat double precision,
                                      p_lng double precision, p_device text)
returns table (checkin_id uuid, status checkin_status, points int)
language sql security definer set search_path = public as $$
  select * from checkin_core(p_user, p_site, p_step, p_lat, p_lng, p_device, 'qr')
$$;

-- 현장 6자리 코드 인증 (api가 코드 HMAC 검증 후 호출, 틀리면 api가 P0011). 거리 확인 없음.
create function do_checkin_code(p_user uuid, p_site uuid, p_step bigint, p_device text)
returns table (checkin_id uuid, status checkin_status, points int)
language sql security definer set search_path = public as $$
  select * from checkin_core(p_user, p_site, p_step, null, null, p_device, 'code')
$$;

-- 출석 도장: 오늘 정상·보류 인증이 있으면 하루 1번. 보류면 +50은 보류 건에 더한다.
create or replace function stamp_attendance(p_user uuid) returns int
language plpgsql security definer set search_path = public as $$
declare v_check uuid; v_status checkin_status;
begin
  select id, status into v_check, v_status from checkins
   where user_id = p_user and local_date = seoul_today() and status in ('ok','held')
   order by (status = 'ok') desc, created_at desc limit 1;
  if v_check is null then raise exception 'no checkin today' using errcode = 'P0005'; end if;
  insert into attendance (user_id, att_date, checkin_id) values (p_user, seoul_today(), v_check);  -- PK가 중복을 막음
  if v_status = 'ok' then
    perform try_award_points(p_user, 50, 'attendance', 'attendance', seoul_today()::text,
                             'att:' || p_user || ':' || seoul_today());
  else
    update point_holds set amount = amount + 50 where checkin_id = v_check and status = 'held';
  end if;
  return (select count(*) from attendance where user_id = p_user and att_date > seoul_today() - 7);
end $$;

-- 어땠나요? → +50P (상한이면 0), 규칙 엔진으로 단계 조정
create or replace function submit_feedback(p_user uuid, p_checkin uuid, p_choice feedback_choice, p_comment text)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_event uuid; v_stage smallint; v_prev feedback_choice;
begin
  select event_id into v_event from checkins where id = p_checkin and user_id = p_user and status = 'ok';
  if v_event is null then raise exception 'checkin not found' using errcode = 'P0008'; end if;

  select choice into v_prev from feedback where user_id = p_user order by created_at desc limit 1;
  insert into feedback (user_id, checkin_id, event_id, choice, comment) values (p_user, p_checkin, v_event, p_choice, p_comment);
  perform try_award_points(p_user, 50, 'feedback', 'checkin', p_checkin::text, 'fb:' || p_checkin);

  select current_stage into v_stage from profiles where id = p_user for update;
  if p_choice = 'hard' and v_stage > 0 then
    update profiles set current_stage = v_stage - 1, suggest_next = false where id = p_user;
    insert into user_stage_history (user_id, from_stage, to_stage, rule_code) values (p_user, v_stage, v_stage - 1, 'hard_once');
  elsif p_choice = 'good' and v_prev = 'good' then
    update profiles set suggest_next = true where id = p_user;        -- 올리지 않고 '함께 제안'만
  elsif p_choice <> 'good' then
    update profiles set suggest_next = false where id = p_user;
  end if;
end $$;

-- 설문 완료 → 설문당 1번. 반환 = 실제 적립액(이미 받았거나 상한이면 0)
create or replace function complete_survey(p_user uuid, p_survey text) returns int
language plpgsql security definer set search_path = public as $$
declare v_rule text; v_reward int; v_period date; v_reason ledger_reason;
begin
  select repeat_rule, reward into v_rule, v_reward from surveys where code = p_survey;
  v_period := case when v_rule = 'monthly' then date_trunc('month', seoul_today())::date else '1900-01-01'::date end;
  insert into survey_completions (user_id, survey_code, period) values (p_user, p_survey, v_period)
  on conflict do nothing;
  if not found then return 0; end if;                -- 이미 받음 (다시 고쳐도 추가 없음)
  v_reason := case p_survey when 'mbti' then 'mbti_test' when 'life' then 'life_survey' else 'status_check' end::ledger_reason;
  return try_award_points(p_user, v_reward, v_reason, 'survey', p_survey, 'survey:' || p_user || ':' || p_survey || ':' || v_period);
end $$;

-- 쿠폰 교환
create or replace function redeem_coupon(p_user uuid, p_coupon uuid) returns text
language plpgsql security definer set search_path = public as $$
declare c coupons%rowtype; v_code text; v_ledger bigint;
begin
  select * into c from coupons where id = p_coupon and active;
  if not found then raise exception 'coupon not available' using errcode = 'P0009'; end if;
  v_code := 'YP-' || upper(substr(encode(gen_random_bytes(6), 'hex'), 1, 4)) || '-' || upper(substr(encode(gen_random_bytes(6), 'hex'), 1, 4));
  v_ledger := award_points(p_user, -c.cost_points, 'coupon_redeem', 'coupon', p_coupon::text, 'redeem:' || v_code);
  insert into coupon_issues (coupon_id, user_id, code, ledger_id, expires_at)
  values (p_coupon, p_user, v_code, v_ledger, now() + make_interval(days => c.valid_days));
  return v_code;
end $$;

-- 보류 결정 (운영자 admin·manager만)
create or replace function decide_hold(p_hold uuid, p_release boolean) returns void
language plpgsql security definer set search_path = public as $$
declare h point_holds%rowtype; v_org uuid;
begin
  select * into h from point_holds where id = p_hold and status = 'held' for update;
  if not found then raise exception 'hold not found' using errcode = 'P0008'; end if;
  select e.org_id into v_org from checkins c join events e on e.id = c.event_id where c.id = h.checkin_id;
  if not exists (select 1 from org_members where org_id = v_org and user_id = auth.uid() and role in ('admin','manager')) then
    raise exception 'not an operator of this org' using errcode = 'P0010';
  end if;
  update point_holds set status = case when p_release then 'released' else 'kept' end::hold_status,
         decided_by = auth.uid(), decided_at = now() where id = p_hold;
  if p_release then
    update checkins set status = 'ok' where id = h.checkin_id;
    perform award_points(h.user_id, h.amount, 'hold_release', 'hold', p_hold::text, 'release:' || p_hold);
  end if;
  perform write_audit(v_org, 'operator', auth.uid()::text, 'L1', 'points.hold_decide', 'hold', p_hold::text,
                      case when p_release then 'released' else 'kept' end, '{}');
end $$;

-- 승인함 결정 (운영자 · L2)
create or replace function decide_proposal(p_id bigint, p_approve boolean) returns void
language plpgsql security definer set search_path = public as $$
declare p agent_proposals%rowtype;
begin
  select * into p from agent_proposals where id = p_id and status = 'pending' for update;
  if not found then raise exception 'proposal not pending' using errcode = 'P0008'; end if;
  if not exists (select 1 from org_members where org_id = p.org_id and user_id = auth.uid() and role in ('admin','manager')) then
    raise exception 'not allowed' using errcode = 'P0010';
  end if;
  if p.level = 'L3' and not exists (select 1 from org_members where org_id = p.org_id and user_id = auth.uid() and role = 'admin') then
    raise exception 'L3 needs an admin' using errcode = 'P0010';
  end if;
  update agent_proposals set status = case when p_approve then 'approved' else 'rejected' end::proposal_status,
         decided_by = auth.uid(), decided_at = now() where id = p_id;
  perform write_audit(p.org_id, 'operator', auth.uid()::text, p.level, 'proposal.decide', 'proposal', p_id::text,
                      case when p_approve then 'approved' else 'rejected' end, jsonb_build_object('kind', p.kind));
end $$;

-- ---------------------------------------------------------------------
-- 3. 뷰 (기관용)
-- ---------------------------------------------------------------------
-- 단계별 인증: 사람 수 5명 미만이면 인증 수도 숨김 (기존 열 유지 + participants 추가)
create or replace view v_org_stage_checkins as
select e.org_id, date_trunc('month', c.local_date)::date as month, e.stage,
       case when count(distinct c.user_id) < 5 then null else count(*) end as checkins,
       k_anon(count(distinct c.user_id)) as participants
  from checkins c join events e on e.id = c.event_id
 where c.status = 'ok' and e.org_id in (select my_org_ids())
 group by 1, 2, 3;

-- 보류 목록: 사람 식별 정보 없음 (익명 ID는 api가 HMAC로 만든다)
create view v_org_holds as
select h.id, h.amount, h.rule_code, h.status, h.created_at, h.appealed_at, e.title as event_title, e.org_id
  from point_holds h join checkins c on c.id = h.checkin_id join events e on e.id = c.event_id
 where e.org_id in (select my_org_ids());

-- 최근 원장(90일): 사용자는 해시 4자리 표시만
create view v_org_ledger_recent as
select l.id, 'U-' || upper(substr(md5(l.user_id::text), 1, 4)) as user_tag, l.amount, l.reason, l.created_at, p.org_id
  from points_ledger l join profiles p on p.id = l.user_id
 where p.org_id in (select my_org_ids()) and l.created_at > now() - interval '90 days';

grant select on v_org_holds, v_org_ledger_recent to authenticated;
grant select on v_org_holds, v_org_ledger_recent to service_role;

-- ---------------------------------------------------------------------
-- 4. 함수 실행 권한
-- ---------------------------------------------------------------------
revoke execute on function try_award_points(uuid,int,ledger_reason,text,text,text) from public;
revoke execute on function checkin_core(uuid,uuid,bigint,double precision,double precision,text,text) from public;
revoke execute on function do_checkin_code(uuid,uuid,bigint,text) from public;
grant execute on function do_checkin_code(uuid,uuid,bigint,text) to service_role;
