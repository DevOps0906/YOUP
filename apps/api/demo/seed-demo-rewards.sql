-- 시연용 포인트·쿠폰·예산·감사 로그 (DB_MODE=memory 에서만, seed-demo.sql 다음) — 명세 10 · 12
-- 시연 상점 PIN은 '1234'. partners.pin_hash에는 해시만 둔다(원문 저장 금지). 해시 만드는 법(apps/api/src/server/pin.ts와 같은 값):
--   node -e "const c=require('crypto');const s=Buffer.from('a1b2c3d4e5f60718293a4b5c6d7e8f90','hex');
--            console.log('scrypt$'+s.toString('hex')+'$'+c.scryptSync('1234',s,32,{N:16384,r:8,p:1}).toString('hex'))"
-- 운영 상점 PIN은 솔트를 무작위로 만든다(hashPin). 이 고정 솔트는 시연 전용이다.

-- 상점 위치 · PIN
insert into venues (id, org_id, neighborhood_id, name, address, lat, lng) values
 ('00000000-0000-0000-0000-0000000000c3', '00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000b1', '[동네 서점]', '[OO구] [동네 A] 골목 12', 37.5019, 127.0381),
 ('00000000-0000-0000-0000-0000000000c4', '00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000b2', '[골목 카페]', '[OO구] [동네 B] 큰길 3', 37.4958, 127.0338);

update partners
   set venue_id = '00000000-0000-0000-0000-0000000000c3',
       pin_hash = 'scrypt$a1b2c3d4e5f60718293a4b5c6d7e8f90$314165da5e380fb99c64855421d1164eb872804855b4df25c03ce18828b48750'
 where id = '00000000-0000-0000-0000-0000000000f1';

insert into partners (id, org_id, venue_id, name, share_rate, pin_hash) values
 ('00000000-0000-0000-0000-0000000000f3', '00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000c4', '[골목 카페]', 0.50,
  'scrypt$a1b2c3d4e5f60718293a4b5c6d7e8f90$314165da5e380fb99c64855421d1164eb872804855b4df25c03ce18828b48750');

insert into coupons (id, partner_id, title, discount_won, cost_points, valid_days) values
 ('00000000-0000-0000-0000-0000000000f4', '00000000-0000-0000-0000-0000000000f3', '음료 1,000원 할인 쿠폰', 1000, 500, 14),
 ('00000000-0000-0000-0000-0000000000f5', '00000000-0000-0000-0000-0000000000f1', '독립출판물 2,000원 할인 쿠폰', 2000, 1500, 30);

-- 이번 달 보상 재원 3행
insert into org_budgets (org_id, source, amount_won, period, note) values
 ('00000000-0000-0000-0000-0000000000a1', 'org_fund',      1500000, date_trunc('month', seoul_today())::date, '청년센터 사업비'),
 ('00000000-0000-0000-0000-0000000000a1', 'partner_share',  300000, date_trunc('month', seoul_today())::date, '제휴 상점 첫 방문 할인 분담'),
 ('00000000-0000-0000-0000-0000000000a1', 'esg',            200000, date_trunc('month', seoul_today())::date, '지역 기업 ESG 후원');

-- 시연 청년 7명: 지난 인증 2건씩 참여 적립(award_points 경유) → 5명은 음료 쿠폰 교환(redeem_coupon 경유) 후 상점에서 사용
select award_points(c.user_id, 500, 'participation', 'checkin', c.id::text, 'checkin:' || c.id)
  from checkins c
 where c.user_id between '00000000-0000-0000-0000-000000000101' and '00000000-0000-0000-0000-000000000107'
   and c.status = 'ok' and c.local_date in (seoul_today() - 1, seoul_today() - 4);

select redeem_coupon(('00000000-0000-0000-0000-0000000001' || lpad(i::text, 2, '0'))::uuid, '00000000-0000-0000-0000-0000000000f4',
                     'demo-seed-redeem-' || i)
  from generate_series(1, 5) i;

update coupon_issues set used_at = issued_at + interval '1 hour'
 where coupon_id = '00000000-0000-0000-0000-0000000000f4';

-- 감사 로그 예시 (사람·AI·시스템, L0~L2)
select write_audit('00000000-0000-0000-0000-0000000000a1', 'agent', 'collector', 'L1', 'event_sources.store', 'event_source', 'demo-1', 'ok', '{}');
select write_audit('00000000-0000-0000-0000-0000000000a1', 'agent', 'recommender', 'L0', 'recommendations.generate', null, null, 'ok', '{"users":8}');
select write_audit('00000000-0000-0000-0000-0000000000a1', 'agent', 'collector', 'L2', 'proposal.create', 'proposal', '1', 'pending', '{"kind":"event_publish"}');
select write_audit('00000000-0000-0000-0000-0000000000a1', 'agent', 'reporter', 'L2', 'proposal.create', 'proposal', '2', 'pending', '{"kind":"point_rules"}');
select write_audit('00000000-0000-0000-0000-0000000000a1', 'agent', 'fraud_rules', 'L1', 'points.hold', 'hold', 'demo', 'held', '{"rule":"same_device"}');
select write_audit('00000000-0000-0000-0000-0000000000a1', 'system', 'api', 'L0', 'coupon.use', 'coupon_issue', id::text, 'used', '{}')
  from coupon_issues where coupon_id = '00000000-0000-0000-0000-0000000000f4';
