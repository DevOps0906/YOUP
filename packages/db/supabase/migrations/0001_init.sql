-- =====================================================================
-- YOUP 데이터베이스 스키마
-- 대상: PostgreSQL 16 + pgvector (self-hosted Supabase, Docker 'db' 컨테이너)
-- 원칙
--   1) 청년 개인 데이터는 RLS로 본인만 읽는다.
--   2) 기관(운영자)은 개인 행을 읽지 못하고 집계 뷰(5명 미만 숨김)만 본다.
--   3) 포인트는 points_ledger 한 테이블에만 쌓고, 적립·차감은 함수 하나로만 한다.
--   4) 사람·AI·시스템의 모든 실행은 audit_log에 남기고, 로그는 고치거나 지울 수 없다.
-- 실행 순서: schema.sql → seed.sql
-- =====================================================================

create extension if not exists pgcrypto;
create extension if not exists vector;
create extension if not exists citext;

-- ---------------------------------------------------------------------
-- 0. 열거형
-- ---------------------------------------------------------------------
create type auth_provider    as enum ('kakao','naver','apple','google');
create type org_kind         as enum ('youth_center','youth_future_center','culture_foundation','district','partner_shop');
create type org_role         as enum ('admin','manager','viewer');
create type event_kind       as enum ('online','exhibition','performance','class','walk_mission','book','volunteer','civic','job_experience','other');
create type event_status     as enum ('draft','pending_approval','published','closed','rejected');
create type source_type      as enum ('culture_portal','public_data_api','district_notice','foundation_notice','center_mission','agency_link','manual');
create type preview_status   as enum ('draft','approved','edited');
create type checkin_status   as enum ('ok','held','rejected');
create type feedback_choice  as enum ('good','so_so','hard');
create type ledger_reason    as enum ('signup','mbti_test','life_survey','status_check','participation','first_visit_bonus',
                                      'attendance','weekly_bonus','feedback','travel_subsidy','hold_release',
                                      'coupon_redeem','expire','adjust');
create type hold_status      as enum ('held','released','kept');
create type application_status as enum ('applied','cancelled','attended','no_show');
create type activity_type    as enum ('impression','detail_view','why_view','dismiss','apply','checkin','feedback','share');
create type permission_level as enum ('L0','L1','L2','L3');
create type proposal_status  as enum ('pending','approved','rejected','executed','failed');
create type actor_type       as enum ('youth','operator','agent','system');
create type travel_mode      as enum ('walk','bus','subway','transfer','online');

-- ---------------------------------------------------------------------
-- 1. 기관 · 생활권 · 회원
-- ---------------------------------------------------------------------
create table orgs (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  kind        org_kind not null,
  region      text not null,                       -- 예: 서울 OO구
  created_at  timestamptz not null default now()
);

create table neighborhoods (                       -- 생활권 안의 동네 (대시보드 '동네별')
  id          uuid primary key default gen_random_uuid(),
  org_id      uuid not null references orgs(id),
  name        text not null,                       -- 예: 역삼동
  lat         double precision not null,
  lng         double precision not null,
  unique (org_id, name)
);

create table org_links (                           -- 상담사가 보내는 활동 링크
  id          uuid primary key default gen_random_uuid(),
  org_id      uuid not null references orgs(id),
  code        text not null unique,                -- youp.kr/j/<code>
  event_ids   uuid[] not null default '{}',
  created_by  uuid not null,                       -- 운영자 auth.users.id
  created_at  timestamptz not null default now(),
  expires_at  timestamptz
);

-- 청년 프로필: 이름·연락처는 받지 않는다 (닉네임·연령대·동네만)
create table profiles (
  id               uuid primary key references auth.users(id) on delete cascade,
  nickname         text not null check (char_length(nickname) between 1 and 20),
  age_band         text not null check (age_band in ('19-24','25-29','30-34','35-39')),
  provider         auth_provider not null,
  org_id           uuid references orgs(id),       -- 소속 생활권 기관 (집계용)
  neighborhood_id  uuid references neighborhoods(id),
  neighborhood_verified_at timestamptz,
  joined_via_link  uuid references org_links(id),
  today_mode       smallint not null default 1 check (today_mode between 0 and 3),  -- 오늘의 방식 0~3
  interests        text[] not null default '{}',   -- 전시·공연·책·걷기·음악·영화·공예·사진
  current_stage    smallint not null default 0 check (current_stage between 0 and 4),
  suggest_next     boolean not null default false, -- ‘좋았어요’ 2번 → 다음 단계 함께 제안
  notify_prefs     jsonb not null default '{"today":true,"applied":true,"expiry":true}',
  created_at       timestamptz not null default now(),
  deleted_at       timestamptz
);
create index on profiles (org_id);
create index on profiles (neighborhood_id);

create table org_members (                         -- 기관 운영자
  org_id      uuid not null references orgs(id),
  user_id     uuid not null references auth.users(id) on delete cascade,
  role        org_role not null default 'manager',
  created_at  timestamptz not null default now(),
  primary key (org_id, user_id)
);

-- ---------------------------------------------------------------------
-- 2. 설문 (MBTI 성향 테스트 · 생활 설문 · 월 1회 상태 체크)
-- ---------------------------------------------------------------------
create table surveys (
  code        text primary key,                    -- mbti / life / status_check
  title       text not null,
  reward      int  not null check (reward >= 0),
  repeat_rule text not null check (repeat_rule in ('once','monthly'))
);

create table survey_questions (
  id          uuid primary key default gen_random_uuid(),
  survey_code text not null references surveys(code),
  ord         smallint not null,
  code        text not null,                       -- 예: distance, budget
  prompt      text not null,
  multi       boolean not null default false,
  options     jsonb not null,                      -- [{"value":"walk15","label":"걸어서 15분 안"}, ...]
  mbti_axis   char(2) check (mbti_axis in ('EI','SN','TF','JP')),
  unique (survey_code, ord),
  unique (survey_code, code)
);

create table survey_responses (
  user_id     uuid not null references profiles(id) on delete cascade,
  question_id uuid not null references survey_questions(id),
  period      date not null default '1900-01-01',  -- once 설문은 고정값, monthly는 그 달 1일
  answer      jsonb not null,
  answered_at timestamptz not null default now(),
  primary key (user_id, question_id, period)
);

create table survey_completions (                  -- 완료 1회 = 포인트 1회
  user_id      uuid not null references profiles(id) on delete cascade,
  survey_code  text not null references surveys(code),
  period       date not null default '1900-01-01',
  completed_at timestamptz not null default now(),
  primary key (user_id, survey_code, period)
);

create table mbti_results (
  user_id      uuid primary key references profiles(id) on delete cascade,
  mbti_type    char(4) not null check (mbti_type ~ '^[EI][SN][TF][JP]$'),
  source       text not null check (source in ('test','manual')),
  axis_scores  jsonb not null default '{}',        -- {"E":1,"I":2,...}
  updated_at   timestamptz not null default now()
);

-- 추천기가 읽는 정리된 선호 (설문 응답에서 api가 갱신)
create table user_preferences (
  user_id          uuid primary key references profiles(id) on delete cascade,
  max_travel       text check (max_travel in ('walk15','bus1','any')),
  monthly_budget   int,                            -- 원, null = 모름
  time_slot        text check (time_slot in ('morning','afternoon','evening','any')),
  weekday_pref     text check (weekday_pref in ('weekday','weekend','any')),
  crowd_tolerance  text check (crowd_tolerance in ('ok','small','quiet')),
  talk_tolerance   text check (talk_tolerance in ('ok','greeting','none')),
  stay_length      text check (stay_length in ('30m','1-2h','half')),
  has_climate_card boolean not null default false, -- 기후동행카드
  benefits         text[] not null default '{}',   -- culture_art_pass, local_culture_pass
  updated_at       timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- 3. 장소 · 행사 · 원문 · 미리보기 · 임베딩
-- ---------------------------------------------------------------------
create table venues (
  id               uuid primary key default gen_random_uuid(),
  org_id           uuid references orgs(id),
  neighborhood_id  uuid references neighborhoods(id),
  name             text not null,
  address          text,
  lat              double precision,
  lng              double precision
);

create table event_sources (                       -- 원문 (값은 고치지 않는다)
  id            uuid primary key default gen_random_uuid(),
  source_type   source_type not null,
  url           text,
  raw_text      text not null,
  extracted     jsonb,                             -- LLM 구조화 결과 {date, place, cost, apply}
  content_hash  text not null unique,              -- 중복 제거 기준
  fetched_at    timestamptz not null default now()
);

create table events (
  id                uuid primary key default gen_random_uuid(),
  org_id            uuid not null references orgs(id),
  venue_id          uuid references venues(id),    -- 온라인이면 null
  source_id         uuid references event_sources(id),
  title             text not null,
  kind              event_kind not null,
  categories        text[] not null default '{}',
  stage             smallint not null check (stage between 0 and 4),
  burden_score      smallint check (burden_score between 0 and 8),
  burden_rubric     jsonb,                         -- {"talk":0,"crowd":2,"duration":1,"apply":0}
  starts_at         timestamptz,
  ends_at           timestamptz,
  is_ongoing        boolean not null default false,
  cost_won          int not null default 0 check (cost_won >= 0),
  capacity          int,
  requires_application boolean not null default false,
  pass_eligible     boolean not null default false, -- 청년문화예술패스 사용 가능
  online_url        text,
  reward_points     int not null check (reward_points >= 0),
  status            event_status not null default 'draft',
  approved_by       uuid,
  published_at      timestamptz,
  created_by_agent  text,
  created_at        timestamptz not null default now(),
  check (kind <> 'online' or venue_id is null)
);
create index on events (org_id, status);
create index on events (stage) where status = 'published';
create index on events (starts_at) where status = 'published';

create table event_previews (                      -- 현장 미리보기 4문항 캐시
  event_id     uuid primary key references events(id) on delete cascade,
  entry        text not null,                      -- 입장 방법
  duration     text not null,                      -- 걸리는 시간
  crowd        text not null,                      -- 예상 인원
  talk         text not null,                      -- 말할 일
  evidence     jsonb not null,                     -- {"entry":{"quote":"...","url":"..."}, ...}
  model        text not null,
  status       preview_status not null default 'draft',
  edited_by    uuid,
  generated_at timestamptz not null default now(),
  edited_at    timestamptz
);

create table event_embeddings (
  event_id    uuid primary key references events(id) on delete cascade,
  embedding   vector(1536) not null,
  model       text not null,
  updated_at  timestamptz not null default now()
);
create index event_embeddings_hnsw on event_embeddings using hnsw (embedding vector_cosine_ops);

create table user_taste_embeddings (
  user_id     uuid primary key references profiles(id) on delete cascade,
  embedding   vector(1536) not null,
  updated_at  timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- 4. 이동 비용
-- ---------------------------------------------------------------------
create table fare_table (
  mode        travel_mode primary key,
  base_fare   int not null check (base_fare >= 0),  -- 편도 원
  valid_from  date not null,
  note        text
);

create table travel_estimates (                    -- 동네 중심 → 장소 경로 캐시
  neighborhood_id uuid not null references neighborhoods(id),
  venue_id        uuid not null references venues(id),
  mode            travel_mode not null,
  minutes         int not null,
  transfers       smallint not null default 0,
  fare_round_trip int not null,                    -- 코드가 fare_table로 계산
  computed_at     timestamptz not null default now(),
  primary key (neighborhood_id, venue_id)
);

-- ---------------------------------------------------------------------
-- 5. 추천 · 활동 로그 · 신청
-- ---------------------------------------------------------------------
create table recommendations (                     -- 매일 06:00 미리 생성
  user_id     uuid not null references profiles(id) on delete cascade,
  rec_date    date not null,
  rank        smallint not null check (rank between 1 and 3),
  event_id    uuid not null references events(id),
  reason      text not null,                       -- 이유 한 줄 (LLM)
  score       real,
  model       text,
  created_at  timestamptz not null default now(),
  primary key (user_id, rec_date, rank)
);

create table activity_log (                        -- 노출 · 상세 · 인증 · 피드백
  id          bigint generated always as identity primary key,
  user_id     uuid not null references profiles(id) on delete cascade,
  type        activity_type not null,
  event_id    uuid references events(id),
  meta        jsonb not null default '{}',
  created_at  timestamptz not null default now()
);
create index on activity_log (user_id, created_at desc);
create index on activity_log (event_id, type);

create table applications (
  user_id     uuid not null references profiles(id) on delete cascade,
  event_id    uuid not null references events(id),
  status      application_status not null default 'applied',
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  primary key (user_id, event_id)
);

-- ---------------------------------------------------------------------
-- 6. QR 인증 · 출석 · 피드백 · 단계
-- ---------------------------------------------------------------------
create table qr_sites (                            -- 행사장 입구, 산책 미션 스팟
  id          uuid primary key default gen_random_uuid(),
  event_id    uuid not null references events(id) on delete cascade,
  label       text not null,
  secret      bytea not null default gen_random_bytes(20),  -- TOTP 비밀값 (60초)
  lat         double precision,
  lng         double precision,
  radius_m    int not null default 50,
  active      boolean not null default true
);

create table checkins (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references profiles(id) on delete cascade,
  event_id     uuid not null references events(id),
  qr_site_id   uuid not null references qr_sites(id),
  token_step   bigint not null,                    -- floor(epoch/60)
  lat          double precision,
  lng          double precision,
  distance_m   int,
  device_id    text not null,
  local_date   date not null default (now() at time zone 'Asia/Seoul')::date,
  status       checkin_status not null default 'ok',
  created_at   timestamptz not null default now(),
  unique (user_id, qr_site_id, local_date)         -- 같은 스팟 하루 1번
);
create index on checkins (device_id, created_at desc);
create index on checkins (event_id, local_date);

create table attendance (                          -- 출석 도장: 하루 1회
  user_id     uuid not null references profiles(id) on delete cascade,
  att_date    date not null,
  checkin_id  uuid not null references checkins(id),
  created_at  timestamptz not null default now(),
  primary key (user_id, att_date)
);

create table feedback (                            -- 어땠나요?
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references profiles(id) on delete cascade,
  checkin_id  uuid not null unique references checkins(id),
  event_id    uuid not null references events(id),
  choice      feedback_choice not null,
  comment     text check (char_length(comment) <= 200),
  ai_summary  text,
  ai_tags     text[] not null default '{}',
  created_at  timestamptz not null default now()
);

create table user_stage_history (
  id          bigint generated always as identity primary key,
  user_id     uuid not null references profiles(id) on delete cascade,
  from_stage  smallint not null,
  to_stage    smallint not null,
  rule_code   text not null,                       -- hard_once / manual ...
  created_at  timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- 7. 포인트 · 보류 · 제휴 상점 · 쿠폰
-- ---------------------------------------------------------------------
create table point_rules (                         -- 바꾸려면 L3 (사람만)
  code        text primary key,
  label       text not null,
  amount_min  int not null,
  amount_max  int not null,
  limit_note  text,
  updated_by  uuid,
  updated_at  timestamptz not null default now(),
  check (amount_max >= amount_min)
);

create table point_balances (                      -- 잔액 (원장 합계와 같아야 함, 행 잠금용)
  user_id     uuid primary key references profiles(id) on delete cascade,
  balance     int not null default 0 check (balance >= 0),
  updated_at  timestamptz not null default now()
);

create table points_ledger (
  id               bigint generated always as identity primary key,
  user_id          uuid not null references profiles(id) on delete cascade,
  amount           int not null check (amount <> 0),
  reason           ledger_reason not null,
  ref_type         text,
  ref_id           text,
  idempotency_key  text not null unique,           -- 같은 적립 두 번 막기
  balance_after    int not null check (balance_after >= 0),
  local_date       date not null default (now() at time zone 'Asia/Seoul')::date,
  expires_on       date,                           -- 적립분 소멸일
  created_at       timestamptz not null default now()
);
create index on points_ledger (user_id, created_at desc);
create index on points_ledger (user_id, local_date);

create table point_holds (                         -- 부정 인증 의심 → 보류 (L1)
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references profiles(id) on delete cascade,
  checkin_id  uuid not null references checkins(id),
  amount      int not null check (amount > 0),
  rule_code   text not null,                       -- same_device / out_of_range ...
  status      hold_status not null default 'held',
  decided_by  uuid,
  decided_at  timestamptz,
  created_at  timestamptz not null default now()
);

create table partners (
  id          uuid primary key default gen_random_uuid(),
  org_id      uuid not null references orgs(id),
  venue_id    uuid references venues(id),
  name        text not null,
  share_rate  numeric(3,2) not null default 0.50 check (share_rate between 0 and 1), -- 첫 방문 할인 분담
  active      boolean not null default true
);

create table coupons (
  id            uuid primary key default gen_random_uuid(),
  partner_id    uuid not null references partners(id),
  title         text not null,
  discount_won  int not null check (discount_won > 0),
  cost_points   int not null check (cost_points > 0),
  valid_days    int not null default 30,
  active        boolean not null default true
);

create table coupon_issues (
  id            uuid primary key default gen_random_uuid(),
  coupon_id     uuid not null references coupons(id),
  user_id       uuid not null references profiles(id) on delete cascade,
  code          text not null unique,
  ledger_id     bigint not null references points_ledger(id),
  issued_at     timestamptz not null default now(),
  expires_at    timestamptz not null,
  used_at       timestamptz
);

-- ---------------------------------------------------------------------
-- 8. AI 에이전트 · 권한 · 제안 · 감사 로그
-- ---------------------------------------------------------------------
create table agents (
  code        text primary key,                    -- orchestrator, collector, previewer, recommender, reporter, fraud_rules
  name        text not null,
  schedule    text not null,
  model_tier  text not null check (model_tier in ('none','small','large','rules'))
);

create table agent_permissions (
  agent_code  text not null references agents(code),
  action      text not null,                       -- events.publish, campaign.run ...
  level       permission_level not null,
  primary key (agent_code, action)
);

create table agent_runs (
  id          bigint generated always as identity primary key,
  agent_code  text not null references agents(code),
  started_at  timestamptz not null default now(),
  finished_at timestamptz,
  status      text not null default 'running' check (status in ('running','ok','error')),
  tokens_in   int not null default 0,
  tokens_out  int not null default 0,
  cost_won    int not null default 0,
  summary     text
);

create table agent_proposals (                     -- 승인함
  id          bigint generated always as identity primary key,
  org_id      uuid not null references orgs(id),
  agent_code  text not null references agents(code),
  kind        text not null,                       -- event_publish / campaign / rec_policy / report_submit
  level       permission_level not null check (level in ('L2','L3')),
  title       text not null,
  rationale   text not null,
  payload     jsonb not null,
  impact      text,
  status      proposal_status not null default 'pending',
  decided_by  uuid,
  decided_at  timestamptz,
  executed_at timestamptz,
  created_at  timestamptz not null default now()
);
create index on agent_proposals (org_id, status);

create table audit_log (
  id           bigint generated always as identity primary key,
  at           timestamptz not null default now(),
  org_id       uuid references orgs(id),
  actor_type   actor_type not null,
  actor_id     text not null,                      -- uuid 또는 에이전트 코드
  level        permission_level not null,
  action       text not null,
  target_type  text,
  target_id    text,
  result       text not null,
  detail       jsonb not null default '{}'
);
create index on audit_log (org_id, at desc);

-- 감사 로그는 고치거나 지울 수 없다
create function audit_log_immutable() returns trigger language plpgsql as $$
begin
  raise exception 'audit_log is append-only';
end $$;
create trigger audit_log_no_update before update or delete on audit_log
  for each row execute function audit_log_immutable();

-- 대시보드 실시간 구독용 카운터 (개인 정보 없음)
create table org_live_counters (
  org_id      uuid not null references orgs(id),
  metric      text not null,                       -- checkins_today / first_participation_month ...
  day         date not null,
  value       int not null default 0,
  updated_at  timestamptz not null default now(),
  primary key (org_id, metric, day)
);

-- =====================================================================
-- 함수
-- =====================================================================

-- 두 좌표 사이 거리(m)
create function haversine_m(lat1 double precision, lng1 double precision, lat2 double precision, lng2 double precision)
returns double precision language sql immutable as $$
  select 2 * 6371000 * asin(sqrt(
    power(sin(radians(lat2 - lat1) / 2), 2) +
    cos(radians(lat1)) * cos(radians(lat2)) * power(sin(radians(lng2 - lng1) / 2), 2)))
$$;

-- 서울 기준 오늘 날짜
create function seoul_today() returns date language sql stable as $$
  select (now() at time zone 'Asia/Seoul')::date
$$;

-- 감사 로그 쓰기
create function write_audit(p_org uuid, p_actor actor_type, p_actor_id text, p_level permission_level,
                            p_action text, p_target_type text, p_target_id text, p_result text, p_detail jsonb default '{}')
returns void language sql security definer set search_path = public as $$
  insert into audit_log (org_id, actor_type, actor_id, level, action, target_type, target_id, result, detail)
  values (p_org, p_actor, p_actor_id, p_level, p_action, p_target_type, p_target_id, p_result, p_detail);
$$;

-- 포인트 적립·차감: 유일한 입구
--   * 같은 idempotency_key는 한 번만 들어간다 (이중 적립 방지)
--   * 적립(양수)은 하루 상한 3,000P (쿠폰·소멸·조정 제외)
--   * 잔액은 point_balances 행을 잠그고 같은 트랜잭션에서 갱신
create function award_points(p_user uuid, p_amount int, p_reason ledger_reason,
                             p_ref_type text, p_ref_id text, p_key text)
returns bigint language plpgsql security definer set search_path = public as $$
declare
  v_bal   int;
  v_today int;
  v_id    bigint;
  v_cap   constant int := 3000;
begin
  if p_amount = 0 then raise exception 'amount must not be zero'; end if;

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

-- QR 참여 인증 (api 컨테이너가 HMAC 토큰을 검증한 뒤 호출)
--   * 토큰 시간 단계는 현재 ±1분만 허용
--   * 위치는 스팟 반경(기본 50m) 안
--   * 같은 기기에서 10분 안에 다른 계정 인증이 2번 이상 → 보류(L1)
create function do_checkin(p_user uuid, p_site uuid, p_step bigint, p_lat double precision,
                           p_lng double precision, p_device text)
returns table (checkin_id uuid, status checkin_status, points int)
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
declare
  s        qr_sites%rowtype;
  e        events%rowtype;
  v_now    bigint := floor(extract(epoch from now()) / 60);
  v_dist   int;
  v_others int;
  v_first  boolean;
  v_id     uuid;
  v_pts    int;
  v_status checkin_status := 'ok';
  v_org    uuid;
begin
  select * into s from qr_sites where id = p_site and active;
  if not found then raise exception 'unknown qr site'; end if;
  if abs(v_now - p_step) > 1 then raise exception 'qr token expired' using errcode = 'P0003'; end if;
  select * into e from events where id = s.event_id and status = 'published';
  if not found then raise exception 'event not open'; end if;

  v_dist := round(haversine_m(p_lat, p_lng, s.lat, s.lng));
  if v_dist > s.radius_m then raise exception 'out of range: % m', v_dist using errcode = 'P0004'; end if;

  select count(distinct c.user_id) into v_others from checkins c
   where c.device_id = p_device and c.user_id <> p_user and c.created_at > now() - interval '10 minutes';
  if v_others >= 2 then v_status := 'held'; end if;

  select not exists (select 1 from checkins c join events ev on ev.id = c.event_id
                      where c.user_id = p_user and ev.venue_id is not distinct from e.venue_id and c.status = 'ok')
    into v_first;

  insert into checkins (user_id, event_id, qr_site_id, token_step, lat, lng, distance_m, device_id, status)
  values (p_user, e.id, p_site, p_step, p_lat, p_lng, v_dist, p_device, v_status)
  returning id into v_id;

  v_pts := e.reward_points + case when v_first then 500 else 0 end;

  if v_status = 'held' then
    insert into point_holds (user_id, checkin_id, amount, rule_code) values (p_user, v_id, v_pts, 'same_device');
    perform write_audit(e.org_id, 'agent', 'fraud_rules', 'L1', 'points.hold', 'checkin', v_id::text, 'held',
                        jsonb_build_object('amount', v_pts, 'rule', 'same_device'));
  else
    perform award_points(p_user, e.reward_points, 'participation', 'checkin', v_id::text, 'checkin:' || v_id);
    if v_first then
      perform award_points(p_user, 500, 'first_visit_bonus', 'checkin', v_id::text, 'first:' || v_id);
    end if;
  end if;

  insert into applications (user_id, event_id, status) values (p_user, e.id, 'attended')
  on conflict (user_id, event_id) do update set status = 'attended', updated_at = now();

  insert into activity_log (user_id, type, event_id, meta)
  values (p_user, 'checkin', e.id, jsonb_build_object('distance_m', v_dist, 'status', v_status));

  insert into org_live_counters (org_id, metric, day, value) values (e.org_id, 'checkins_today', seoul_today(), 1)
  on conflict (org_id, metric, day) do update set value = org_live_counters.value + 1, updated_at = now();

  perform write_audit(e.org_id, 'system', 'api', 'L0', 'checkin.create', 'checkin', v_id::text, v_status::text, '{}');
  return query select v_id, v_status, case when v_status = 'ok' then v_pts else 0 end;
end $$;

-- 출석 도장: 그날 정상 인증이 있어야 하고, 하루 1번
create function stamp_attendance(p_user uuid) returns int
language plpgsql security definer set search_path = public as $$
declare v_check uuid;
begin
  select id into v_check from checkins
   where user_id = p_user and local_date = seoul_today() and status = 'ok'
   order by created_at desc limit 1;
  if v_check is null then raise exception 'no checkin today' using errcode = 'P0005'; end if;
  insert into attendance (user_id, att_date, checkin_id) values (p_user, seoul_today(), v_check);
  perform award_points(p_user, 50, 'attendance', 'attendance', seoul_today()::text,
                       'att:' || p_user || ':' || seoul_today());
  return (select count(*) from attendance where user_id = p_user and att_date > seoul_today() - 7);
end $$;

-- 주 3회 출석 보너스 (매일 00:10 cron이 어제 기준으로 실행)
create function grant_weekly_bonus(p_day date default seoul_today() - 1) returns int
language plpgsql security definer set search_path = public as $$
declare r record; n int := 0;
begin
  for r in
    select a.user_id from attendance a
     where a.att_date between p_day - 6 and p_day
     group by a.user_id having count(*) >= 3
  loop
    begin
      perform award_points(r.user_id, 500, 'weekly_bonus', 'week', p_day::text,
                           'weekly:' || r.user_id || ':' || to_char(p_day, 'IYYY-IW'));
      n := n + 1;
    exception when sqlstate 'P0001' then null;     -- 상한이면 건너뜀
    end;
  end loop;
  return n;
end $$;

-- 어땠나요? → +50P, 규칙 엔진으로 단계 조정
create function submit_feedback(p_user uuid, p_checkin uuid, p_choice feedback_choice, p_comment text)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_event uuid; v_stage smallint; v_prev feedback_choice;
begin
  select event_id into v_event from checkins where id = p_checkin and user_id = p_user and status = 'ok';
  if v_event is null then raise exception 'checkin not found'; end if;

  select choice into v_prev from feedback where user_id = p_user order by created_at desc limit 1;
  insert into feedback (user_id, checkin_id, event_id, choice, comment) values (p_user, p_checkin, v_event, p_choice, p_comment);
  perform award_points(p_user, 50, 'feedback', 'checkin', p_checkin::text, 'fb:' || p_checkin);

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

-- 설문 완료 → 설문당 1번만 포인트
create function complete_survey(p_user uuid, p_survey text) returns int
language plpgsql security definer set search_path = public as $$
declare v_rule text; v_reward int; v_period date; v_reason ledger_reason;
begin
  select repeat_rule, reward into v_rule, v_reward from surveys where code = p_survey;
  v_period := case when v_rule = 'monthly' then date_trunc('month', seoul_today())::date else '1900-01-01'::date end;
  insert into survey_completions (user_id, survey_code, period) values (p_user, p_survey, v_period)
  on conflict do nothing;
  if not found then return 0; end if;                -- 이미 받음 (다시 고쳐도 추가 없음)
  v_reason := case p_survey when 'mbti' then 'mbti_test' when 'life' then 'life_survey' else 'status_check' end::ledger_reason;
  perform award_points(p_user, v_reward, v_reason, 'survey', p_survey, 'survey:' || p_user || ':' || p_survey || ':' || v_period);
  return v_reward;
end $$;

-- 쿠폰 교환
create function redeem_coupon(p_user uuid, p_coupon uuid) returns text
language plpgsql security definer set search_path = public as $$
declare c coupons%rowtype; v_code text; v_ledger bigint;
begin
  select * into c from coupons where id = p_coupon and active;
  if not found then raise exception 'coupon not available'; end if;
  v_code := 'YP-' || upper(substr(encode(gen_random_bytes(6), 'hex'), 1, 4)) || '-' || upper(substr(encode(gen_random_bytes(6), 'hex'), 1, 4));
  v_ledger := award_points(p_user, -c.cost_points, 'coupon_redeem', 'coupon', p_coupon::text, 'redeem:' || v_code);
  insert into coupon_issues (coupon_id, user_id, code, ledger_id, expires_at)
  values (p_coupon, p_user, v_code, v_ledger, now() + make_interval(days => c.valid_days));
  return v_code;
end $$;

-- 보류 결정 (운영자)
create function decide_hold(p_hold uuid, p_release boolean) returns void
language plpgsql security definer set search_path = public as $$
declare h point_holds%rowtype; v_org uuid;
begin
  select * into h from point_holds where id = p_hold and status = 'held' for update;
  if not found then raise exception 'hold not found'; end if;
  select e.org_id into v_org from checkins c join events e on e.id = c.event_id where c.id = h.checkin_id;
  if not exists (select 1 from org_members where org_id = v_org and user_id = auth.uid()) then
    raise exception 'not an operator of this org';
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
create function decide_proposal(p_id bigint, p_approve boolean) returns void
language plpgsql security definer set search_path = public as $$
declare p agent_proposals%rowtype;
begin
  select * into p from agent_proposals where id = p_id and status = 'pending' for update;
  if not found then raise exception 'proposal not pending'; end if;
  if not exists (select 1 from org_members where org_id = p.org_id and user_id = auth.uid() and role in ('admin','manager')) then
    raise exception 'not allowed';
  end if;
  if p.level = 'L3' and not exists (select 1 from org_members where org_id = p.org_id and user_id = auth.uid() and role = 'admin') then
    raise exception 'L3 needs an admin';
  end if;
  update agent_proposals set status = case when p_approve then 'approved' else 'rejected' end::proposal_status,
         decided_by = auth.uid(), decided_at = now() where id = p_id;
  perform write_audit(p.org_id, 'operator', auth.uid()::text, p.level, 'proposal.decide', 'proposal', p_id::text,
                      case when p_approve then 'approved' else 'rejected' end, jsonb_build_object('kind', p.kind));
end $$;

-- 추천 1단계: 조건으로 걸러낸 후보 (코드 영역, LLM 없음)
create function candidate_events(p_user uuid, p_day date default seoul_today(), p_limit int default 20)
returns table (event_id uuid, stage smallint, similarity real, fare_round_trip int, minutes int)
language sql stable security definer set search_path = public as $$
  with u as (
    select p.id, p.current_stage, p.suggest_next, p.neighborhood_id, coalesce(up.max_travel, 'any') as max_travel,
           up.monthly_budget, coalesce(up.has_climate_card, false) as climate, t.embedding
      from profiles p
      left join user_preferences up on up.user_id = p.id
      left join user_taste_embeddings t on t.user_id = p.id
     where p.id = p_user
  )
  select e.id, e.stage,
         case when u.embedding is null then null else (1 - (ee.embedding <=> u.embedding))::real end,
         case when u.climate and te.mode in ('bus','subway','transfer') then 0 else coalesce(te.fare_round_trip, 0) end,
         coalesce(te.minutes, 0)
    from u
    join events e on e.status = 'published'
    left join event_embeddings ee on ee.event_id = e.id
    left join travel_estimates te on te.venue_id = e.venue_id and te.neighborhood_id = u.neighborhood_id
   where (e.is_ongoing or coalesce(e.ends_at, e.starts_at)::date >= p_day)
     and e.stage between greatest(u.current_stage - 1, 0) and u.current_stage + case when u.suggest_next then 1 else 0 end
     and (u.monthly_budget is null or e.cost_won <= u.monthly_budget)
     and (e.stage <> 1 or u.max_travel = 'any' or te.mode is null
          or (u.max_travel = 'walk15' and te.mode = 'walk' and te.minutes <= 15)
          or (u.max_travel = 'bus1' and te.transfers = 0))
     and not exists (select 1 from activity_log a where a.user_id = u.id and a.event_id = e.id and a.type = 'dismiss')
   order by case when u.embedding is null then 0 else ee.embedding <=> u.embedding end
   limit p_limit
$$;

-- =====================================================================
-- 집계 뷰 (기관용 · 개인 식별 없음 · 5명 미만 숨김)
--   뷰는 소유자 권한으로 실행되며, 호출한 운영자의 기관 것만 돌려준다.
-- =====================================================================
create function my_org_ids() returns setof uuid language sql stable security definer set search_path = public as $$
  select org_id from org_members where user_id = auth.uid()
$$;

create function k_anon(n bigint) returns bigint language sql immutable as $$
  select case when n < 5 then null else n end
$$;

create view v_org_weekly_participants as
select e.org_id, date_trunc('week', c.local_date)::date as week,
       k_anon(count(distinct c.user_id)) as participants
  from checkins c join events e on e.id = c.event_id
 where c.status = 'ok' and e.org_id in (select my_org_ids())
 group by 1, 2;

create view v_org_stage_checkins as
select e.org_id, date_trunc('month', c.local_date)::date as month, e.stage,
       k_anon(count(*)) as checkins
  from checkins c join events e on e.id = c.event_id
 where c.status = 'ok' and e.org_id in (select my_org_ids())
 group by 1, 2, 3;

create view v_org_first_participation as
with f as (
  select p.org_id, p.id, p.created_at,
         (select min(c.created_at) from checkins c where c.user_id = p.id and c.status = 'ok') as first_at
    from profiles p where p.deleted_at is null and p.org_id in (select my_org_ids())
)
select org_id, date_trunc('month', created_at)::date as cohort,
       k_anon(count(*)) as signups,
       k_anon(count(*) filter (where first_at <= created_at + interval '30 days')) as first_within_30d,
       round(100.0 * count(*) filter (where first_at <= created_at + interval '30 days') / nullif(count(*), 0), 1) as rate_pct
  from f group by 1, 2;

create view v_org_neighborhood_participants as
select p.org_id, n.name as neighborhood, date_trunc('month', c.local_date)::date as month,
       k_anon(count(distinct c.user_id)) as participants
  from checkins c join profiles p on p.id = c.user_id join neighborhoods n on n.id = p.neighborhood_id
 where c.status = 'ok' and p.org_id in (select my_org_ids())
 group by 1, 2, 3;

create view v_org_travel_mode as
select p.org_id, te.mode, date_trunc('month', c.local_date)::date as month, k_anon(count(*)) as checkins
  from checkins c join profiles p on p.id = c.user_id join events e on e.id = c.event_id
  left join travel_estimates te on te.venue_id = e.venue_id and te.neighborhood_id = p.neighborhood_id
 where c.status = 'ok' and p.org_id in (select my_org_ids())
 group by 1, 2, 3;

create view v_org_mbti_axes as
select p.org_id, axis, letter, k_anon(count(*)) as users
  from mbti_results m join profiles p on p.id = m.user_id
  cross join lateral (values ('EI', substr(m.mbti_type,1,1)), ('SN', substr(m.mbti_type,2,1)),
                             ('TF', substr(m.mbti_type,3,1)), ('JP', substr(m.mbti_type,4,1))) v(axis, letter)
 where p.org_id in (select my_org_ids())
 group by 1, 2, 3;

create view v_org_survey_answers as
select p.org_id, q.survey_code, q.code as question, r.period, r.answer #>> '{}' as answer, k_anon(count(*)) as users
  from survey_responses r join survey_questions q on q.id = r.question_id join profiles p on p.id = r.user_id
 where p.org_id in (select my_org_ids()) and q.survey_code in ('life','status_check') and not q.multi
 group by 1, 2, 3, 4, 5;

-- =====================================================================
-- RLS
-- =====================================================================
alter table profiles            enable row level security;
alter table org_members         enable row level security;
alter table survey_responses    enable row level security;
alter table survey_completions  enable row level security;
alter table mbti_results        enable row level security;
alter table user_preferences    enable row level security;
alter table user_taste_embeddings enable row level security;
alter table recommendations     enable row level security;
alter table activity_log        enable row level security;
alter table applications        enable row level security;
alter table checkins            enable row level security;
alter table attendance          enable row level security;
alter table feedback            enable row level security;
alter table user_stage_history  enable row level security;
alter table point_balances      enable row level security;
alter table points_ledger       enable row level security;
alter table point_holds         enable row level security;
alter table coupon_issues       enable row level security;
alter table events              enable row level security;
alter table event_previews      enable row level security;
alter table event_sources       enable row level security;
alter table event_embeddings    enable row level security;
alter table venues              enable row level security;
alter table qr_sites            enable row level security;
alter table partners            enable row level security;
alter table coupons             enable row level security;
alter table surveys             enable row level security;
alter table survey_questions    enable row level security;
alter table fare_table          enable row level security;
alter table travel_estimates    enable row level security;
alter table point_rules         enable row level security;
alter table orgs                enable row level security;
alter table neighborhoods       enable row level security;
alter table org_links           enable row level security;
alter table agents              enable row level security;
alter table agent_permissions   enable row level security;
alter table agent_runs          enable row level security;
alter table agent_proposals     enable row level security;
alter table audit_log           enable row level security;
alter table org_live_counters   enable row level security;

-- 청년: 본인 행만
create policy own_profile_select on profiles for select to authenticated using (id = auth.uid());
create policy own_profile_update on profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());
create policy own_profile_insert on profiles for insert to authenticated with check (id = auth.uid());

create policy own_rows on survey_responses   for all    to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy own_rows on survey_completions for select to authenticated using (user_id = auth.uid());
create policy own_rows on mbti_results       for all    to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy own_rows on user_preferences   for all    to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy own_rows on recommendations    for select to authenticated using (user_id = auth.uid());
create policy own_rows on activity_log       for select to authenticated using (user_id = auth.uid());
create policy own_insert on activity_log     for insert to authenticated with check (user_id = auth.uid() and type in ('impression','detail_view','why_view','dismiss','share'));
create policy own_rows on applications       for all    to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid() and status in ('applied','cancelled'));
create policy own_rows on checkins           for select to authenticated using (user_id = auth.uid());
create policy own_rows on attendance         for select to authenticated using (user_id = auth.uid());
create policy own_rows on feedback           for select to authenticated using (user_id = auth.uid());
create policy own_rows on user_stage_history for select to authenticated using (user_id = auth.uid());
create policy own_rows on point_balances     for select to authenticated using (user_id = auth.uid());
create policy own_rows on points_ledger      for select to authenticated using (user_id = auth.uid());
create policy own_rows on point_holds        for select to authenticated using (user_id = auth.uid());
create policy own_rows on coupon_issues      for select to authenticated using (user_id = auth.uid());

-- 공개 정보: 게시된 것만
create policy read_published on events         for select to authenticated using (status = 'published' or org_id in (select my_org_ids()));
create policy read_published on event_previews for select to authenticated using (status <> 'draft' or event_id in (select id from events where org_id in (select my_org_ids())));
create policy read_all on venues           for select to authenticated using (true);
create policy read_all on partners         for select to authenticated using (active);
create policy read_all on coupons          for select to authenticated using (active);
create policy read_all on surveys          for select to authenticated using (true);
create policy read_all on survey_questions for select to authenticated using (true);
create policy read_all on fare_table       for select to authenticated using (true);
create policy read_all on point_rules      for select to authenticated using (true);
create policy read_all on orgs             for select to authenticated using (true);
create policy read_all on neighborhoods    for select to authenticated using (true);
create policy read_all on agents           for select to authenticated using (true);

-- 운영자: 자기 기관 운영 데이터만 (개인 기록 테이블에는 정책 없음 → 못 읽음)
create policy org_rows on org_members       for select to authenticated using (org_id in (select my_org_ids()));
create policy org_rows on event_sources     for select to authenticated using (exists (select 1 from events e where e.source_id = event_sources.id and e.org_id in (select my_org_ids())));
create policy org_rows on qr_sites          for select to authenticated using (event_id in (select id from events where org_id in (select my_org_ids())));
create policy org_rows on org_links         for all    to authenticated using (org_id in (select my_org_ids())) with check (org_id in (select my_org_ids()));
create policy org_rows on agent_proposals   for select to authenticated using (org_id in (select my_org_ids()));
create policy org_rows on audit_log         for select to authenticated using (org_id in (select my_org_ids()));
create policy org_rows on org_live_counters for select to authenticated using (org_id in (select my_org_ids()));
create policy org_rows on agent_runs        for select to authenticated using (exists (select 1 from org_members where user_id = auth.uid()));
create policy org_rows on agent_permissions for select to authenticated using (exists (select 1 from org_members where user_id = auth.uid()));
create policy org_update on events          for update to authenticated using (org_id in (select my_org_ids())) with check (org_id in (select my_org_ids()));
create policy org_update on event_previews  for update to authenticated using (event_id in (select id from events where org_id in (select my_org_ids())));

-- 함수 실행 권한: 포인트·인증 함수는 서버(service_role)만
revoke execute on function award_points(uuid,int,ledger_reason,text,text,text) from public;
revoke execute on function do_checkin(uuid,uuid,bigint,double precision,double precision,text) from public;
revoke execute on function stamp_attendance(uuid) from public;
revoke execute on function grant_weekly_bonus(date) from public;
revoke execute on function submit_feedback(uuid,uuid,feedback_choice,text) from public;
revoke execute on function complete_survey(uuid,text) from public;
revoke execute on function redeem_coupon(uuid,uuid) from public;
revoke execute on function candidate_events(uuid,date,int) from public;
revoke execute on function write_audit(uuid,actor_type,text,permission_level,text,text,text,text,jsonb) from public;
grant execute on function award_points(uuid,int,ledger_reason,text,text,text), do_checkin(uuid,uuid,bigint,double precision,double precision,text),
  stamp_attendance(uuid), grant_weekly_bonus(date), submit_feedback(uuid,uuid,feedback_choice,text), complete_survey(uuid,text),
  redeem_coupon(uuid,uuid), candidate_events(uuid,date,int), write_audit(uuid,actor_type,text,permission_level,text,text,text,text,jsonb) to service_role;
grant execute on function decide_hold(uuid,boolean), decide_proposal(bigint,boolean) to authenticated;

grant usage on schema public to authenticated, service_role;
grant select, insert, update on all tables in schema public to authenticated;
grant all on all tables in schema public to service_role;
grant select on v_org_weekly_participants, v_org_stage_checkins, v_org_first_participation,
  v_org_neighborhood_participants, v_org_travel_mode, v_org_mbti_axes, v_org_survey_answers to authenticated;
revoke update, delete on audit_log from authenticated, service_role;
revoke insert, update on points_ledger, point_balances, checkins, attendance, feedback, coupon_issues, point_holds from authenticated;

-- 대시보드 실시간 구독 (Supabase realtime 컨테이너가 있을 때만)
do $$ begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table org_live_counters, agent_proposals;
  end if;
end $$;
