-- YOUP 기본 데이터 (schema.sql 다음에 실행)
begin;

insert into surveys (code,title,reward,repeat_rule) values
 ('mbti','MBTI 성향 테스트 (12문항)',300,'once'),
 ('life','생활 설문 (10문항)',300,'once'),
 ('status_check','월 1회 상태 체크',100,'monthly');

insert into survey_questions (survey_code,ord,code,prompt,multi,options,mbti_axis) values
 ('mbti',1,'q1','주말 오후가 갑자기 비면 나는',false,'[{"value": "E", "label": "사람을 만나서 기운을 얻는다"}, {"value": "I", "label": "혼자 쉬면서 기운을 채운다"}]'::jsonb,'EI'),
 ('mbti',2,'q2','공방 클래스를 고른다면 나는',false,'[{"value": "S", "label": "손으로 직접 만들어 보는 체험"}, {"value": "N", "label": "작품에 담긴 이야기를 듣는 해설"}]'::jsonb,'SN'),
 ('mbti',3,'q3','행사 정보를 볼 때 먼저 보는 것은',false,'[{"value": "T", "label": "시간·비용·거리"}, {"value": "F", "label": "분위기와 다녀온 사람의 소감"}]'::jsonb,'TF'),
 ('mbti',4,'q4','가고 싶은 행사를 찾으면 나는',false,'[{"value": "J", "label": "미리 신청해 둔다"}, {"value": "P", "label": "그날 기분을 보고 정한다"}]'::jsonb,'JP'),
 ('mbti',5,'q5','처음 가는 전시에서 나는',false,'[{"value": "I", "label": "혼자 천천히 둘러보는 게 편하다"}, {"value": "E", "label": "누군가와 이야기하며 보는 게 좋다"}]'::jsonb,'EI'),
 ('mbti',6,'q6','처음 걷는 동네에서 눈이 가는 것은',false,'[{"value": "S", "label": "가게와 간판처럼 눈앞에 있는 것"}, {"value": "N", "label": "이 동네의 옛 모습을 상상하는 것"}]'::jsonb,'SN'),
 ('mbti',7,'q7','같이 본 공연이 별로였다면 나는',false,'[{"value": "T", "label": "어디가 아쉬웠는지 이야기한다"}, {"value": "F", "label": "함께 보낸 시간이 좋았다고 말한다"}]'::jsonb,'TF'),
 ('mbti',8,'q8','산책을 나가면 나는',false,'[{"value": "J", "label": "정해 둔 코스를 따라 걷는다"}, {"value": "P", "label": "발길 닿는 대로 걷는다"}]'::jsonb,'JP'),
 ('mbti',9,'q9','작은 모임에서 처음 본 사람과 나는',false,'[{"value": "E", "label": "내가 먼저 말을 건다"}, {"value": "I", "label": "누가 말을 걸어 주면 편하다"}]'::jsonb,'EI'),
 ('mbti',10,'q10','서점에서 손이 먼저 가는 책은',false,'[{"value": "S", "label": "실용서·여행기처럼 바로 쓸 수 있는 책"}, {"value": "N", "label": "소설·에세이처럼 이야기가 있는 책"}]'::jsonb,'SN'),
 ('mbti',11,'q11','활동을 마치고 남기고 싶은 것은',false,'[{"value": "T", "label": "몇 번 다녀왔는지 같은 기록"}, {"value": "F", "label": "그때 어떤 기분이었는지 한 줄"}]'::jsonb,'TF'),
 ('mbti',12,'q12','이번 달 문화생활 계획은',false,'[{"value": "J", "label": "달력에 미리 적어 둔다"}, {"value": "P", "label": "생기면 그때 간다"}]'::jsonb,'JP');

insert into survey_questions (survey_code,ord,code,prompt,multi,options,mbti_axis) values
 ('life',1,'home_area','주로 어느 동네에서 지내나요?',false,'[{"value": "home", "label": "집 근처", "hint": "[역삼동] 기준으로 찾아요"}, {"value": "school_work", "label": "학교·직장 근처", "hint": "낮 시간 위주로 찾아요"}, {"value": "both", "label": "둘 다", "hint": "두 곳 모두에서 찾아요"}]'::jsonb,null),
 ('life',2,'weekday','활동하기 편한 요일은 언제예요?',false,'[{"value": "weekday", "label": "평일", "hint": "퇴근·공강 뒤 짧게"}, {"value": "weekend", "label": "주말", "hint": "시간 여유 있게"}, {"value": "any", "label": "상관없어요", "hint": "요일 구분 없이"}]'::jsonb,null),
 ('life',3,'distance','어디까지 가 볼 수 있을 것 같나요?',false,'[{"value": "walk15", "label": "걸어서 15분 안", "hint": "동네 안에서만 추천해요"}, {"value": "bus1", "label": "버스 한 번이면 괜찮아요", "hint": "왕복 교통비를 같이 보여 드려요"}, {"value": "any", "label": "거리는 상관없어요", "hint": "좋아하는 행사 위주로 골라요"}, {"value": "climate_card", "label": "기후동행카드가 있어요", "toggle": true}]'::jsonb,null),
 ('life',4,'budget','한 달 여가 예산은 어느 정도예요?',false,'[{"value": "0", "label": "무료만 볼래요", "hint": "0원"}, {"value": "10000", "label": "1만 원 안", "hint": "입장료·재료비 포함"}, {"value": "30000", "label": "3만 원 안", "hint": "가끔은 유료도 괜찮아요"}, {"value": "more", "label": "그 이상", "hint": "비용보다 내용이 중요해요"}]'::jsonb,null),
 ('life',5,'time_slot','편한 시간대는 언제예요?',false,'[{"value": "morning", "label": "오전", "hint": "12시 전"}, {"value": "afternoon", "label": "오후", "hint": "12시~18시"}, {"value": "evening", "label": "저녁", "hint": "19시 이후"}, {"value": "any", "label": "그때그때 달라요", "hint": "시간대 구분 없이"}]'::jsonb,null),
 ('life',6,'crowd','사람이 많은 곳은 어떤가요?',false,'[{"value": "ok", "label": "괜찮아요", "hint": "축제·공연도 좋아요"}, {"value": "small", "label": "10명 안쪽이 편해요", "hint": "소규모 위주로"}, {"value": "quiet", "label": "되도록 한산한 곳", "hint": "평일·한산한 시간 위주로"}]'::jsonb,null),
 ('life',7,'talk','처음 보는 사람과 이야기하는 건요?',false,'[{"value": "ok", "label": "괜찮아요", "hint": "자기소개가 있어도 좋아요"}, {"value": "greeting", "label": "짧은 인사 정도", "hint": "인사만 하면 되는 곳"}, {"value": "none", "label": "말 안 해도 되는 곳", "hint": "조용히 참여할 수 있는 곳"}]'::jsonb,null),
 ('life',8,'benefits','쓸 수 있는 혜택이 있나요?',true,'[{"value": "culture_art_pass", "label": "청년문화예술패스", "hint": "공연·전시·영화·도서 비용 지원"}, {"value": "local_culture_pass", "label": "지자체 청년 문화패스", "hint": "예: 서울청년문화패스"}, {"value": "none", "label": "없어요", "hint": "무료 활동 위주로 찾아요"}]'::jsonb,null),
 ('life',9,'stay','한 번 나가면 얼마나 있다 오고 싶나요?',false,'[{"value": "30m", "label": "30분 안", "hint": "짧게 다녀올래요"}, {"value": "1-2h", "label": "1~2시간", "hint": "적당히 둘러볼래요"}, {"value": "half", "label": "반나절도 괜찮아요", "hint": "길어도 좋아요"}]'::jsonb,null),
 ('life',10,'notify','추천 알림은 언제 받을까요?',false,'[{"value": "morning", "label": "아침에", "hint": "오늘의 할 일을 미리"}, {"value": "evening", "label": "저녁에", "hint": "퇴근길에 한 번"}, {"value": "off", "label": "받지 않을게요", "hint": "앱을 열 때만 볼게요"}]'::jsonb,null),
 ('status_check',1,'went_out','이번 달, 집 밖에 나간 날은',false,'[{"value": "rare", "label": "거의 없었어요"}, {"value": "sometimes", "label": "가끔"}, {"value": "often", "label": "자주"}]'::jsonb,null),
 ('status_check',2,'new_activity','새로 해 본 활동은',false,'[{"value": "0", "label": "없어요"}, {"value": "1", "label": "1개"}, {"value": "2+", "label": "2개 이상"}]'::jsonb,null),
 ('status_check',3,'next_month','다음 달에는',false,'[{"value": "same", "label": "지금처럼"}, {"value": "more", "label": "조금 더 해 볼래요"}, {"value": "rest", "label": "잠시 쉴래요"}]'::jsonb,null);

insert into point_rules (code,label,amount_min,amount_max,limit_note) values
 ('signup','소셜 로그인 가입',500,500,'1회'),
 ('mbti_test','MBTI 성향 테스트',300,300,'1회 · 다시 해도 추가 없음'),
 ('life_survey','생활 설문',300,300,'1회 · 고쳐도 추가 없음'),
 ('stage0','0단계 참여',100,100,'활동당 1회'),
 ('stage1','1단계 참여',300,500,'QR 인증'),
 ('stage2','2단계 참여',1000,1000,'+ 교통비 보전 최대 1,500P'),
 ('stage3','3단계 참여',1500,3000,'QR 인증 · 운영자 확인'),
 ('first_visit','첫 참여 보너스 (장소별)',500,500,'장소당 1회'),
 ('attendance','QR 참여 후 출석',50,50,'하루 1회'),
 ('weekly_bonus','주 3회 출석',500,500,'다음 날 지급'),
 ('feedback','어땠나요? · 한 줄 소감',50,50,'활동당 1회'),
 ('status_check','월 1회 상태 체크',100,100,'한 달에 1회'),
 ('travel_subsidy','교통비 보전 (2단계부터)',0,1500,'왕복 교통비 50%'),
 ('daily_cap','하루 적립 상한',3000,3000,'넘으면 적립 안 됨');

insert into fare_table (mode,base_fare,valid_from,note) values
 ('walk',0,'2025-06-28','도보'),
 ('online',0,'2025-06-28','온라인'),
 ('bus',1500,'2025-06-28','서울 시내버스 카드 기준'),
 ('subway',1550,'2025-06-28','수도권 지하철 기본요금'),
 ('transfer',1550,'2025-06-28','환승 · 기본요금 + 거리 추가는 경로 API 값 사용');

insert into agents (code,name,schedule,model_tier) values
 ('orchestrator','오케스트레이터','상시','none'),
 ('collector','행사 수집','1시간마다','small'),
 ('previewer','미리보기·부담도','새 행사마다','large'),
 ('recommender','추천 (RAG)','매일 06:00','large'),
 ('reporter','리포트·캠페인','주 1회 · 월 1회','large'),
 ('fraud_rules','부정 인증 감시','실시간','rules');

insert into agent_permissions (agent_code,action,level) values
 ('recommender','recommendations.generate','L0'),
 ('previewer','feedback.summarize','L0'),
 ('collector','event_sources.store','L1'),
 ('fraud_rules','points.hold','L1'),
 ('previewer','events.publish','L2'),
 ('collector','events.publish','L2'),
 ('reporter','campaign.run','L2'),
 ('reporter','report.submit','L2'),
 ('reporter','rec_policy.change','L2'),
 ('reporter','point_rules.change','L3'),
 ('reporter','budget.change','L3');

-- 시연용 생활권 (기관명·장소명은 자리표시)
insert into orgs (id,name,kind,region) values ('00000000-0000-0000-0000-0000000000a1','[OO구] 청년센터','youth_center','서울 [OO구]');
insert into neighborhoods (id,org_id,name,lat,lng) values
 ('00000000-0000-0000-0000-0000000000b1','00000000-0000-0000-0000-0000000000a1','[동네 A]',37.5006,127.0364),
 ('00000000-0000-0000-0000-0000000000b2','00000000-0000-0000-0000-0000000000a1','[동네 B]',37.4950,127.0330);
insert into venues (id,org_id,neighborhood_id,name,lat,lng) values
 ('00000000-0000-0000-0000-0000000000c1','00000000-0000-0000-0000-0000000000a1','00000000-0000-0000-0000-0000000000b1','[구립도서관]',37.5012,127.0371),
 ('00000000-0000-0000-0000-0000000000c2','00000000-0000-0000-0000-0000000000a1','00000000-0000-0000-0000-0000000000b2','[문화원]',37.5080,127.0450);
insert into events (id,org_id,venue_id,title,kind,categories,stage,burden_score,starts_at,ends_at,cost_won,reward_points,pass_eligible,status,published_at) values
 ('00000000-0000-0000-0000-0000000000d1','00000000-0000-0000-0000-0000000000a1','00000000-0000-0000-0000-0000000000c1','기획전 「동네의 기억」','exhibition','{전시}',1,1,'2026-12-01 09:00+09','2026-12-20 21:00+09',0,500,true,'published',now()),
 ('00000000-0000-0000-0000-0000000000d2','00000000-0000-0000-0000-0000000000a1','00000000-0000-0000-0000-0000000000c2','4인 드로잉 클래스','class','{공예}',2,3,'2026-12-12 14:00+09','2026-12-12 16:00+09',0,1000,false,'published',now());
insert into events (id,org_id,title,kind,categories,stage,burden_score,is_ongoing,cost_won,reward_points,online_url,status,published_at) values
 ('00000000-0000-0000-0000-0000000000d3','00000000-0000-0000-0000-0000000000a1','온라인 전시 해설 「동네의 기억」','online','{전시}',0,0,true,0,100,'https://example.org/online-talk','published',now());
insert into travel_estimates (neighborhood_id,venue_id,mode,minutes,transfers,fare_round_trip) values
 ('00000000-0000-0000-0000-0000000000b1','00000000-0000-0000-0000-0000000000c1','walk',8,0,0),
 ('00000000-0000-0000-0000-0000000000b1','00000000-0000-0000-0000-0000000000c2','bus',15,0,3000);
insert into qr_sites (id,event_id,label,lat,lng) values
 ('00000000-0000-0000-0000-0000000000e1','00000000-0000-0000-0000-0000000000d1','도서관 2층 입구',37.5012,127.0371),
 ('00000000-0000-0000-0000-0000000000e2','00000000-0000-0000-0000-0000000000d2','문화원 2층',37.5080,127.0450);
insert into partners (id,org_id,venue_id,name,share_rate) values ('00000000-0000-0000-0000-0000000000f1','00000000-0000-0000-0000-0000000000a1',null,'[동네 서점]',0.50);
insert into coupons (id,partner_id,title,discount_won,cost_points) values ('00000000-0000-0000-0000-0000000000f2','00000000-0000-0000-0000-0000000000f1','3,000원 할인 쿠폰',3000,3000);
commit;
