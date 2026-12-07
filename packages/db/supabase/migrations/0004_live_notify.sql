-- =====================================================================
-- 0004 콘솔 현황 실시간 알림 (ADR 0009 · 명세 11 · 기획서 6-1 "실시간")
--   1) 기관 단위 변경을 pg_notify('org_live')로 알린다 → api가 LISTEN 후 SSE로 콘솔에 전달
--      (Supabase가 없는 지금의 경로. 메모리 DB(PGlite)에서도 같은 방식으로 동작)
--   2) Supabase가 있으면 supabase_realtime 발행에 org_live_counters · agent_proposals를 넣는다
--      (콘솔이 RLS org_rows 정책으로 자기 기관 행만 구독)
-- 알림 내용에는 개인 정보를 넣지 않는다: 기관 ID · 지표 이름 · 집계 값만.
-- 트리거 함수는 security invoker(기본)로 둔다 — 직접 호출할 일이 없고 권한을 넓히지 않는다.
-- =====================================================================

create function notify_org_live_counter() returns trigger
language plpgsql set search_path = public as $$
begin
  perform pg_notify('org_live', json_build_object(
    'orgId', new.org_id, 'metric', new.metric, 'day', new.day, 'value', new.value)::text);
  return null;
end $$;

create trigger org_live_counters_notify
  after insert or update of value on org_live_counters
  for each row execute function notify_org_live_counter();

-- 승인함: 새 제안·결정이 생기면 '승인 대기' 숫자가 바뀐다 (제목·내용은 보내지 않음)
create function notify_org_live_proposal() returns trigger
language plpgsql set search_path = public as $$
begin
  if tg_op = 'UPDATE' and new.status is not distinct from old.status then return null; end if;
  perform pg_notify('org_live', json_build_object(
    'orgId', new.org_id, 'metric', 'proposals', 'day', seoul_today(), 'value', null)::text);
  return null;
end $$;

create trigger agent_proposals_notify
  after insert or update of status on agent_proposals
  for each row execute function notify_org_live_proposal();

-- 보류: 새 보류·결정이 생기면 '보류 대기' 숫자가 바뀐다 (사용자·금액은 보내지 않음)
create function notify_org_live_hold() returns trigger
language plpgsql set search_path = public as $$
declare v_org uuid;
begin
  if tg_op = 'UPDATE' and new.status is not distinct from old.status then return null; end if;
  select e.org_id into v_org from checkins c join events e on e.id = c.event_id where c.id = new.checkin_id;
  if v_org is not null then
    perform pg_notify('org_live', json_build_object(
      'orgId', v_org, 'metric', 'holds', 'day', seoul_today(), 'value', null)::text);
  end if;
  return null;
end $$;

create trigger point_holds_notify
  after insert or update of status on point_holds
  for each row execute function notify_org_live_hold();

revoke all on function notify_org_live_counter() from public;
revoke all on function notify_org_live_proposal() from public;
revoke all on function notify_org_live_hold() from public;

-- Supabase Realtime 발행 (Supabase가 아닌 Postgres·PGlite에는 발행이 없으므로 건너뛴다)
-- 0001이 이미 넣은 테이블은 건너뛴다(같은 테이블을 다시 넣으면 Supabase에서 오류 — 2026-12-07 실제 Supabase 적용 중 발견해 수정)
do $$ declare t text; begin
  if not exists (select 1 from pg_publication where pubname = 'supabase_realtime') then return; end if;
  foreach t in array array['org_live_counters', 'agent_proposals'] loop
    if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;
