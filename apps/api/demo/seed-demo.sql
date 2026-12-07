-- 시연용 데이터 (DB_MODE=memory 에서만 적용, packages/db/supabase/seed.sql 다음)
-- 사람·기관 이름은 모두 가상. 콘솔 집계가 5명 미만 숨김에 걸리지 않도록 지난 인증 기록을 넣는다.

-- 현장 미리보기 (승인됨) — 원문 값은 events 그대로, 미리보기는 근거 인용과 함께
insert into event_previews (event_id, entry, duration, crowd, talk, evidence, model, status) values
 ('00000000-0000-0000-0000-0000000000d1',
  '예약 없이 2층 전시실로 바로 들어가요. 입구에서 이름을 묻지 않아요.',
  '천천히 둘러보면 30~40분이에요.',
  '평일 오후엔 열 명 안쪽이에요.',
  '말할 일은 없어요. 해설은 QR로 들어요.',
  '{"entry":{"quote":"별도 예약 없이 관람 가능","url":"https://example.org/notice/1"},"duration":{"quote":"관람 소요 약 30분"},"crowd":{"quote":"평일 방문객 하루 평균 60명"},"talk":{"quote":"QR 오디오 해설 제공"}}',
  'demo', 'approved'),
 ('00000000-0000-0000-0000-0000000000d2',
  '신청한 사람만 들어가요. 문화원 2층 강의실이에요.',
  '두 시간이에요. 중간에 10분 쉬어요.',
  '강사 포함 다섯 명이에요.',
  '처음에 이름(별칭)만 말해요. 나머지는 그리기만 해요.',
  '{"entry":{"quote":"사전 신청자에 한함"},"duration":{"quote":"14:00~16:00"},"crowd":{"quote":"정원 4명"},"talk":{"quote":"자기소개 1분"}}',
  'demo', 'approved');

-- 시연 청년 8명 (가상) + 지난 2주 인증 기록
insert into auth.users (id)
select ('00000000-0000-0000-0000-0000000001' || lpad(i::text, 2, '0'))::uuid from generate_series(1, 8) i;

insert into profiles (id, nickname, age_band, provider, org_id, neighborhood_id, current_stage)
select ('00000000-0000-0000-0000-0000000001' || lpad(i::text, 2, '0'))::uuid,
       '시연' || i, (array['19-24','25-29','30-34'])[1 + i % 3], 'kakao',
       '00000000-0000-0000-0000-0000000000a1',
       case when i % 2 = 0 then '00000000-0000-0000-0000-0000000000b1' else '00000000-0000-0000-0000-0000000000b2' end::uuid,
       1
  from generate_series(1, 8) i;

insert into checkins (user_id, event_id, qr_site_id, token_step, lat, lng, distance_m, device_id, local_date, status, created_at)
select ('00000000-0000-0000-0000-0000000001' || lpad(u::text, 2, '0'))::uuid,
       '00000000-0000-0000-0000-0000000000d1', '00000000-0000-0000-0000-0000000000e1',
       floor(extract(epoch from now()) / 60)::bigint - d * 1440, 37.5012, 127.0371, 5,
       'demo-device-' || u, seoul_today() - d, 'ok', now() - make_interval(days => d)
  from generate_series(1, 7) u, generate_series(1, 13, 3) d;

-- 적립 보류 1건 (같은 기기 규칙) — 콘솔 승인함 '적립 보류' 탭 시연용
with c as (
  insert into checkins (user_id, event_id, qr_site_id, token_step, lat, lng, distance_m, device_id, local_date, status)
  values ('00000000-0000-0000-0000-000000000108', '00000000-0000-0000-0000-0000000000d1', '00000000-0000-0000-0000-0000000000e1',
          floor(extract(epoch from now()) / 60)::bigint - 30, 37.5012, 127.0371, 8, 'demo-device-1', seoul_today(), 'held')
  returning id
)
insert into point_holds (user_id, checkin_id, amount, rule_code)
select '00000000-0000-0000-0000-000000000108', id, 1000, 'same_device' from c;

-- 승인함: AI 제안 2건 (L2 행사 게시 · L3 포인트 규칙)
insert into agent_proposals (org_id, agent_code, kind, level, title, rationale, payload, impact) values
 ('00000000-0000-0000-0000-0000000000a1', 'collector', 'event_publish', 'L2',
  '구청 공지 「겨울 골목 사진 산책」 게시',
  '구청 문화과 공지 원문에서 일시·장소·비용을 그대로 옮겼어요. 부담도 1(혼자 걷기).',
  '{"title":"겨울 골목 사진 산책","stage":1,"cost_won":0,"reward_points":300,"source":"district_notice"}',
  '1단계 활동이 이번 주 1개 늘어요'),
 ('00000000-0000-0000-0000-0000000000a1', 'reporter', 'point_rules', 'L3',
  '첫 참여 보너스 500P → 700P 상향 제안',
  '지난달 첫 참여 전환이 목표(25%)보다 4%p 낮아요. 보너스 상향 시 예산 영향은 월 약 6만 원이에요.',
  '{"code":"first_visit_bonus","from":500,"to":700}',
  '월 예산 +60,000원(추정)');

-- 운영 카운터 기준값 (오늘)
insert into org_live_counters (org_id, metric, day, value) values
 ('00000000-0000-0000-0000-0000000000a1', 'checkins_today', seoul_today(), 1)
on conflict (org_id, metric, day) do nothing;
