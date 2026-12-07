-- 시연용 설문 응답 (DB_MODE=memory 에서만, seed-demo.sql 다음) — 명세 03 콘솔 ‘설문 응답 집계’
-- 시연 청년 8명(…0101~0108)이 MBTI·생활 설문·이번 달 상태 체크를 마친 상태. 앞의 5명은 첫 보기를 골라 5명 이상 칸이 생긴다.

with u as (
  select i, ('00000000-0000-0000-0000-0000000001' || lpad(i::text, 2, '0'))::uuid as id from generate_series(1, 8) i
)
insert into mbti_results (user_id, mbti_type, source, axis_scores)
select id, (array['INFP','ISFJ','INTP','ISFP','ISTJ','ENFP','ESTP','INFJ'])[i], 'manual', '{}'::jsonb from u;

with u as (
  select i, ('00000000-0000-0000-0000-0000000001' || lpad(i::text, 2, '0'))::uuid as id from generate_series(1, 8) i
),
q as (
  select q.id, q.survey_code, q.ord, q.multi,
         (select jsonb_agg(o) from jsonb_array_elements(q.options) o where not coalesce((o ->> 'toggle')::boolean, false)) as opts
    from survey_questions q where q.survey_code in ('life', 'status_check')
)
insert into survey_responses (user_id, question_id, period, answer)
select u.id, q.id,
       case when q.survey_code = 'status_check' then date_trunc('month', seoul_today())::date else '1900-01-01'::date end,
       case when q.multi then jsonb_build_array(v.value) else to_jsonb(v.value) end
  from u cross join q
  cross join lateral (
    select q.opts -> (case when u.i <= 5 then 0 else (u.i + q.ord) % jsonb_array_length(q.opts) end) ->> 'value' as value
  ) v;

select complete_survey(('00000000-0000-0000-0000-0000000001' || lpad(i::text, 2, '0'))::uuid, s)
  from generate_series(1, 8) i, unnest(array['mbti', 'life', 'status_check']) s;
