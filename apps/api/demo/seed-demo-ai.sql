-- 시연 데이터: AI (명세 04·05·12) — DB_MODE=memory 에서만, seed-demo.sql 다음
-- 원문(event_sources)·부담도 루브릭·수집 에이전트가 올린 승인 대기 행사·에이전트 실행 기록

insert into event_sources (id, source_type, url, raw_text, extracted, content_hash, fetched_at) values
 ('00000000-0000-0000-0000-0000000005a1', 'foundation_notice', 'https://example.org/notice/1',
  E'[구립도서관] 기획전 「동네의 기억」\n일시: 2026-12-01 ~ 2026-12-20, 09:00~21:00\n장소: [구립도서관] 2층 전시실\n비용: 무료\n신청: 별도 예약 없이 관람 가능\n관람 소요 약 30분. 평일 방문객 하루 평균 60명.\nQR 오디오 해설 제공.',
  '{"cost":0,"apply":false}', 'demo-source-d1', now() - interval '10 days'),
 ('00000000-0000-0000-0000-0000000005a2', 'district_notice', 'https://example.org/notice/2',
  E'[문화원] 4인 드로잉 클래스\n일시: 2026-12-12 14:00~16:00\n장소: [문화원] 2층 강의실\n비용: 무료 (재료 제공)\n신청: 사전 신청자에 한함, 정원 4명\n자기소개 1분 뒤 각자 그리기.',
  '{"cost":0,"apply":true,"capacity":4}', 'demo-source-d2', now() - interval '8 days'),
 ('00000000-0000-0000-0000-0000000005a3', 'district_notice', 'https://example.org/notice/3',
  E'[OO구] 겨울 골목 사진 산책\n일시: 2026-12-19 10:00~11:30\n장소: [구립도서관] 앞 집결\n비용: 무료\n신청: 필요 없음\n혼자 걸으며 골목 사진 3장을 찍는 산책 미션이에요. 해설 없이 지도만 드려요.',
  '{"cost":0,"apply":false}', 'demo-source-d4', now() - interval '1 day');

update events set source_id = '00000000-0000-0000-0000-0000000005a1',
                  burden_rubric = '{"talk":0,"crowd":1,"duration":0,"apply":0}'
 where id = '00000000-0000-0000-0000-0000000000d1';
update events set source_id = '00000000-0000-0000-0000-0000000005a2', requires_application = true,
                  burden_rubric = '{"talk":1,"crowd":0,"duration":1,"apply":1}'
 where id = '00000000-0000-0000-0000-0000000000d2';
update events set burden_rubric = '{"talk":0,"crowd":0,"duration":0,"apply":0}'
 where id = '00000000-0000-0000-0000-0000000000d3';

-- 수집 에이전트가 올린 행사 (승인 대기 · 미리보기 초안은 청년 앱에 보이지 않음)
insert into events (id, org_id, venue_id, source_id, title, kind, categories, stage, burden_score, burden_rubric,
                    starts_at, ends_at, cost_won, reward_points, status, created_by_agent) values
 ('00000000-0000-0000-0000-0000000000d4', '00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000c1',
  '00000000-0000-0000-0000-0000000005a3', '겨울 골목 사진 산책', 'walk_mission', '{걷기,사진}', 1, 1,
  '{"talk":0,"crowd":0,"duration":1,"apply":0}', '2026-12-19 10:00+09', '2026-12-19 11:30+09', 0, 300,
  'pending_approval', 'collector');

insert into event_previews (event_id, entry, duration, crowd, talk, evidence, model, status, generated_at) values
 ('00000000-0000-0000-0000-0000000000d4',
  '신청 없이 도서관 앞으로 가면 돼요.',
  '한 시간 반 정도 걸어요.',
  '혼자 걷는 미션이라 사람을 마주칠 일이 적어요.',
  '말할 일은 없어요. 지도만 받아요.',
  '{"entry":{"quote":"신청: 필요 없음","url":"https://example.org/notice/3"},"duration":{"quote":"일시: 2026-12-19 10:00~11:30"},"crowd":{"quote":"혼자 걸으며 골목 사진 3장을 찍는 산책 미션이에요."},"talk":{"quote":"해설 없이 지도만 드려요."}}',
  'mock-large@preview-2026-12-07.1', 'draft', now() - interval '1 day');

-- seed-demo.sql의 게시 제안이 이 행사를 가리키게 한다 (승인 후 워커가 게시)
update agent_proposals
   set payload = payload || '{"eventId":"00000000-0000-0000-0000-0000000000d4","sourceId":"00000000-0000-0000-0000-0000000005a3"}'::jsonb
 where kind = 'event_publish' and payload->>'title' = '겨울 골목 사진 산책';

-- 에이전트 실행 기록 (이번 달 비용 합계 시연)
insert into agent_runs (agent_code, started_at, finished_at, status, tokens_in, tokens_out, cost_won, summary) values
 ('collector',   now() - interval '1 day 2 hours', now() - interval '1 day 2 hours' + interval '40 seconds', 'ok', 1820, 240, 12, '공지 3건 확인 · 새 원문 1건 저장(L1) · 게시 제안 1건(L2)'),
 ('previewer',   now() - interval '1 day 1 hour',  now() - interval '1 day 1 hour' + interval '25 seconds', 'ok', 2410, 610, 96, '미리보기 초안 1건 · 근거 검증 통과 1건'),
 ('recommender', now() - interval '1 day',         now() - interval '1 day' + interval '3 minutes', 'ok', 18400, 2100, 640, '9명 추천 생성 · LLM 통과 8명 · 규칙 대체 1명'),
 ('recommender', now() - interval '2 hours',       now() - interval '2 hours' + interval '3 minutes', 'ok', 18900, 2150, 655, '9명 추천 생성 · LLM 통과 9명 · 규칙 대체 0명'),
 ('collector',   now() - interval '1 hour',        now() - interval '1 hour' + interval '30 seconds', 'ok', 1790, 0, 3, '공지 3건 확인 · 새 원문 0건(중복)');

select write_audit('00000000-0000-0000-0000-0000000000a1', 'agent', 'collector', 'L1', 'event_sources.store',
                   'event_source', '00000000-0000-0000-0000-0000000005a3', 'reported', '{"run":"demo"}');
select write_audit('00000000-0000-0000-0000-0000000000a1', 'agent', 'collector', 'L2', 'events.publish',
                   'event', '00000000-0000-0000-0000-0000000000d4', 'proposed', '{"run":"demo"}');
