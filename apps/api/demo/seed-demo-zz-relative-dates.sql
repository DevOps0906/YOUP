-- 시연 데이터 마지막 단계 (DB_MODE=memory 전용, 이름순으로 가장 뒤)
-- packages/db 시드의 고정 날짜(2026-12-01~20)가 지나도 시연·통합 테스트가 깨지지 않도록 오늘 기준 상대 날짜로 옮긴다.
update events set starts_at = date_trunc('day', now() at time zone 'Asia/Seoul') at time zone 'Asia/Seoul' - interval '6 days' + interval '9 hours',
                  ends_at   = date_trunc('day', now() at time zone 'Asia/Seoul') at time zone 'Asia/Seoul' + interval '13 days' + interval '21 hours'
 where id = '00000000-0000-0000-0000-0000000000d1';
update events set starts_at = date_trunc('day', now() at time zone 'Asia/Seoul') at time zone 'Asia/Seoul' + interval '5 days' + interval '14 hours',
                  ends_at   = date_trunc('day', now() at time zone 'Asia/Seoul') at time zone 'Asia/Seoul' + interval '5 days' + interval '16 hours'
 where id = '00000000-0000-0000-0000-0000000000d2';

-- 교통비 보전 계산식은 미결정(기획서 16장) — 화면 안내와 맞춘다
update point_rules set limit_note = '교통비 보전은 기관 확정 후 안내' where code = 'stage2';
update point_rules set limit_note = '계산식 기관 확정 전 (적립하지 않음)' where code = 'travel_subsidy';
