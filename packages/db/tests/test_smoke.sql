-- 로컬 검증 시나리오: A의 하루 (가입 → 설문 → QR 인증 → 출석 → 어땠나요? → 쿠폰)
\set ON_ERROR_STOP 1
\set A '''11111111-1111-1111-1111-111111111111'''
\set B '''22222222-2222-2222-2222-222222222222'''
\set OP '''99999999-9999-9999-9999-999999999999'''
insert into auth.users values (:A), (:B), (:OP);
insert into profiles (id,nickname,age_band,provider,org_id,neighborhood_id,current_stage)
values (:A,'[별칭]','25-29','kakao','00000000-0000-0000-0000-0000000000a1','00000000-0000-0000-0000-0000000000b1',1),
       (:B,'[별칭2]','19-24','naver','00000000-0000-0000-0000-0000000000a1','00000000-0000-0000-0000-0000000000b1',0);
insert into org_members values ('00000000-0000-0000-0000-0000000000a1', :OP, 'admin');

-- 가입 500
select award_points(:A, 500, 'signup', 'profile', :A, 'signup:' || :A) is not null as signup_ok;
select award_points(:A, 500, 'signup', 'profile', :A, 'signup:' || :A) is not null as signup_again_same_row;
-- MBTI 완료 300, 두 번째는 0
select complete_survey(:A, 'mbti') as mbti_first, complete_survey(:A, 'mbti') as mbti_second;
-- 추천 후보
select count(*) as candidates from candidate_events(:A);
-- QR 인증: 위치 32m 안
select * from do_checkin(:A, '00000000-0000-0000-0000-0000000000e1', floor(extract(epoch from now())/60)::bigint, 37.5014, 127.0373, 'dev-A');
-- 같은 스팟 같은 날 다시 → 실패해야 함
do $$ begin
  perform do_checkin('11111111-1111-1111-1111-111111111111','00000000-0000-0000-0000-0000000000e1', floor(extract(epoch from now())/60)::bigint, 37.5014, 127.0373, 'dev-A');
  raise exception 'duplicate checkin was allowed';
exception when unique_violation then raise notice 'dup checkin blocked: ok';
end $$;
-- 만료 토큰 → 실패
do $$ begin
  perform do_checkin('22222222-2222-2222-2222-222222222222','00000000-0000-0000-0000-0000000000e1', floor(extract(epoch from now())/60)::bigint - 5, 37.5014, 127.0373, 'dev-B');
  raise exception 'expired token was allowed';
exception when sqlstate 'P0003' then raise notice 'expired token blocked: ok';
end $$;
-- 50m 밖 → 실패
do $$ begin
  perform do_checkin('22222222-2222-2222-2222-222222222222','00000000-0000-0000-0000-0000000000e1', floor(extract(epoch from now())/60)::bigint, 37.5040, 127.0371, 'dev-B');
  raise exception 'out of range was allowed';
exception when sqlstate 'P0004' then raise notice 'out of range blocked: ok';
end $$;
-- 출석 50, 두 번째는 실패
select stamp_attendance(:A) as attended_last7;
do $$ begin
  perform stamp_attendance('11111111-1111-1111-1111-111111111111');
  raise exception 'double attendance allowed';
exception when unique_violation then raise notice 'double attendance blocked: ok';
end $$;
-- 어땠나요? good
select submit_feedback(:A, (select id from checkins where user_id = :A limit 1), 'good', '조용해서 좋았어요');
-- 잔액 = 원장 합계
select b.balance, (select sum(amount) from points_ledger where user_id = :A) as ledger_sum
  from point_balances b where user_id = :A;
-- 잔액 부족이면 쿠폰 교환 실패
do $$ begin
  perform redeem_coupon('11111111-1111-1111-1111-111111111111', '00000000-0000-0000-0000-0000000000f2');
  raise exception 'redeem without balance allowed';
exception when sqlstate 'P0002' then raise notice 'insufficient balance blocked: ok';
end $$;
-- 운영자 조정 +2,000 (상한 제외) 뒤 쿠폰 교환 3,000P
select award_points(:A, 2000, 'adjust', 'test', 'topup', 'topup') is not null as topup;
select redeem_coupon(:A, '00000000-0000-0000-0000-0000000000f2') like 'YP-%' as coupon_ok;
select balance as after_coupon from point_balances where user_id = :A;
-- 하루 상한: 오늘 이미 적립 (500+300+500+500+50+50=1900) → 2000 요청 시 1100만 적립
select award_points(:A, 2000, 'participation', 'test', 'cap', 'cap-test') is not null as cap_call;
select amount as capped_amount from points_ledger where idempotency_key = 'cap-test';
do $$ begin
  perform award_points('11111111-1111-1111-1111-111111111111', 10, 'feedback', 'test', 'x', 'cap-test-2');
  raise exception 'cap not enforced';
exception when sqlstate 'P0001' then raise notice 'daily cap enforced: ok';
end $$;
-- 같은 기기 여러 계정 → 보류
insert into auth.users values ('33333333-3333-3333-3333-333333333333'), ('44444444-4444-4444-4444-444444444444');
insert into profiles (id,nickname,age_band,provider,org_id) values
 ('33333333-3333-3333-3333-333333333333','c','25-29','google','00000000-0000-0000-0000-0000000000a1'),
 ('44444444-4444-4444-4444-444444444444','d','25-29','apple','00000000-0000-0000-0000-0000000000a1');
select status from do_checkin(:B, '00000000-0000-0000-0000-0000000000e1', floor(extract(epoch from now())/60)::bigint, 37.5012, 127.0371, 'dev-A');
select status from do_checkin('33333333-3333-3333-3333-333333333333', '00000000-0000-0000-0000-0000000000e1', floor(extract(epoch from now())/60)::bigint, 37.5012, 127.0371, 'dev-A');
select count(*) as holds from point_holds;
-- 감사 로그는 못 지움
do $$ begin
  delete from audit_log;
  raise exception 'audit delete allowed';
exception when raise_exception then
  if sqlerrm = 'audit delete allowed' then raise; end if;
  raise notice 'audit log immutable: ok';
end $$;

-- RLS: A로 로그인하면 자기 원장만, 운영자는 개인 원장 0행 + 집계 뷰
set role authenticated;
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', false);
select count(*) as a_sees_own_ledger, count(distinct user_id) as distinct_users from points_ledger;
select count(*) as a_sees_profiles from profiles;
select set_config('request.jwt.claim.sub', '99999999-9999-9999-9999-999999999999', false);
select count(*) as operator_sees_ledger from points_ledger;
select count(*) as operator_sees_checkins from checkins;
select * from v_org_stage_checkins;
select count(*) as audit_rows_for_operator from audit_log;
reset role;
