import { z } from 'zod';
import {
  Interest,
  MbtiAxis,
  SurveyOption,
  mbtiAxisLetters,
  type AdminSurveysResponse,
  type MbtiAxisScores,
  type MbtiLetter,
  type MbtiResult,
  type ProfilePrefsResponse,
  type SaveMbtiRequest,
  type SaveMbtiResponse,
  type SaveSurveyRequest,
  type SaveSurveyResponse,
  type SurveyAnswer,
  type SurveyCode,
  type SurveyDetailResponse,
  type SurveyQuestion,
  type UpdateProfileRequest,
} from '@youp/core/contracts/survey';
import type { Operator } from '../auth';
import { iso, type Db } from '../db';
import { HttpError } from '../errors';

// ---------------------------------------------------------------------------
// 순수 함수 (채점 · 생활 설문 → 추천 선호)
// ---------------------------------------------------------------------------

/** 축마다 고른 쪽 수를 세고, 2개 이상 고른 쪽을 고른다. 축마다 3문항(홀수)이 아니면 null */
export function scoreMbti(
  picks: readonly { axis: MbtiAxis; value: MbtiLetter }[],
): { type: string; axisScores: Record<MbtiLetter, number> } | null {
  const scores: Record<MbtiLetter, number> = { E: 0, I: 0, S: 0, N: 0, T: 0, F: 0, J: 0, P: 0 };
  for (const { axis, value } of picks) {
    if (!mbtiAxisLetters[axis].includes(value)) return null;
    scores[value] += 1;
  }
  let type = '';
  for (const axis of MbtiAxis.options) {
    const [a, b] = mbtiAxisLetters[axis];
    if (scores[a] + scores[b] !== 3) return null;
    type += scores[a] >= 2 ? a : b;
  }
  return { type, axisScores: scores };
}

export interface LifePreferences {
  maxTravel: 'walk15' | 'bus1' | 'any';
  monthlyBudget: number | null;
  timeSlot: 'morning' | 'afternoon' | 'evening' | 'any';
  weekdayPref: 'weekday' | 'weekend' | 'any';
  crowdTolerance: 'ok' | 'small' | 'quiet' | null;
  talkTolerance: 'ok' | 'greeting' | 'none' | null;
  stayLength: '30m' | '1-2h' | 'half' | null;
  benefits: string[];
}

function pick<T extends string>(value: SurveyAnswer | undefined, allowed: readonly T[]): T | null {
  return typeof value === 'string' && (allowed as readonly string[]).includes(value) ? (value as T) : null;
}

const BUDGETS: Record<string, number> = { '0': 0, '10000': 10000, '30000': 30000 };

/** 생활 설문 답 → user_preferences. 건너뛴 문항(답 없음)은 ‘상관없음’(any 또는 null = 조건 없음) */
export function lifePreferences(answers: Readonly<Record<string, SurveyAnswer | undefined>>): LifePreferences {
  const budget = answers.budget;
  const benefits = answers.benefits;
  return {
    maxTravel: pick(answers.distance, ['walk15', 'bus1', 'any'] as const) ?? 'any',
    monthlyBudget: typeof budget === 'string' && budget in BUDGETS ? (BUDGETS[budget] ?? null) : null,
    timeSlot: pick(answers.time_slot, ['morning', 'afternoon', 'evening', 'any'] as const) ?? 'any',
    weekdayPref: pick(answers.weekday, ['weekday', 'weekend', 'any'] as const) ?? 'any',
    crowdTolerance: pick(answers.crowd, ['ok', 'small', 'quiet'] as const),
    talkTolerance: pick(answers.talk, ['ok', 'greeting', 'none'] as const),
    stayLength: pick(answers.stay, ['30m', '1-2h', 'half'] as const),
    benefits: Array.isArray(benefits) ? benefits.filter((b) => b === 'culture_art_pass' || b === 'local_culture_pass') : [],
  };
}

/** 답이 문항의 보기 안에 있는지 (토글 보기는 답으로 받지 않는다). 틀리면 BAD_REQUEST */
export function assertAnswer(q: Pick<SurveyQuestion, 'multi' | 'options'>, answer: SurveyAnswer): void {
  if (answer === null) return;
  const allowed = new Set(q.options.filter((o) => !o.toggle).map((o) => o.value));
  if (q.multi) {
    if (!Array.isArray(answer) || answer.length === 0) throw new HttpError('BAD_REQUEST');
    if (new Set(answer).size !== answer.length || !answer.every((v) => allowed.has(v))) throw new HttpError('BAD_REQUEST');
  } else if (typeof answer !== 'string' || !allowed.has(answer)) {
    throw new HttpError('BAD_REQUEST');
  }
}

// ---------------------------------------------------------------------------
// DB
// ---------------------------------------------------------------------------

const Options = z.array(SurveyOption);
const AnswerValue = z.union([z.string(), z.array(z.string())]);

interface SurveyRow {
  code: string;
  title: string;
  reward: number;
  repeat_rule: 'once' | 'monthly';
  period: string;
}

async function loadSurvey(db: Db, code: SurveyCode): Promise<{ survey: SurveyRow; questions: SurveyQuestion[] }> {
  const s = await db.query<SurveyRow>(
    `select code, title, reward, repeat_rule,
            (case when repeat_rule = 'monthly' then date_trunc('month', seoul_today())::date
                  else '1900-01-01'::date end)::text as period
       from surveys where code = $1`,
    [code],
  );
  const survey = s.rows[0];
  if (!survey) throw new HttpError('NOT_FOUND');
  const q = await db.query<{ id: string; ord: number; code: string; prompt: string; multi: boolean; options: unknown; mbti_axis: string | null }>(
    `select id, ord, code, prompt, multi, options, mbti_axis from survey_questions where survey_code = $1 order by ord`,
    [code],
  );
  return {
    survey,
    questions: q.rows.map((r) => {
      const options = Options.safeParse(r.options);
      const axis = MbtiAxis.safeParse(r.mbti_axis?.trim());
      return {
        id: r.id,
        ord: r.ord,
        code: r.code,
        prompt: r.prompt,
        multi: r.multi,
        options: options.success ? options.data : [],
        mbtiAxis: axis.success ? axis.data : null,
      };
    }),
  };
}

async function myAnswers(db: Db, userId: string, code: SurveyCode, period: string): Promise<Record<string, SurveyAnswer>> {
  const { rows } = await db.query<{ code: string; answer: unknown }>(
    `select q.code, r.answer
       from survey_responses r join survey_questions q on q.id = r.question_id
      where r.user_id = $1 and q.survey_code = $2 and r.period = $3::date`,
    [userId, code, period],
  );
  const out: Record<string, SurveyAnswer> = {};
  for (const r of rows) {
    const v = AnswerValue.safeParse(r.answer);
    if (v.success) out[r.code] = v.data;
  }
  return out;
}

async function isCompleted(db: Db, userId: string, code: SurveyCode, period: string): Promise<boolean> {
  const { rows } = await db.query<{ done: boolean }>(
    `select exists (select 1 from survey_completions where user_id = $1 and survey_code = $2 and period = $3::date) as done`,
    [userId, code, period],
  );
  return rows[0]?.done ?? false;
}

async function climateToggles(db: Db, userId: string): Promise<string[]> {
  const { rows } = await db.query<{ has_climate_card: boolean }>(
    `select has_climate_card from user_preferences where user_id = $1`,
    [userId],
  );
  return rows[0]?.has_climate_card ? ['climate_card'] : [];
}

export async function getSurvey(db: Db, userId: string, code: SurveyCode): Promise<SurveyDetailResponse> {
  const { survey, questions } = await loadSurvey(db, code);
  return {
    code,
    title: survey.title,
    reward: survey.reward,
    repeatRule: survey.repeat_rule,
    period: survey.period,
    completed: await isCompleted(db, userId, code, survey.period),
    questions,
    answers: await myAnswers(db, userId, code, survey.period),
    toggles: code === 'life' ? await climateToggles(db, userId) : [],
  };
}

async function upsertAnswer(db: Db, userId: string, questionId: string, period: string, answer: SurveyAnswer): Promise<void> {
  if (answer === null) {
    await db.query(`delete from survey_responses where user_id = $1 and question_id = $2 and period = $3::date`, [userId, questionId, period]);
    return;
  }
  await db.query(
    `insert into survey_responses (user_id, question_id, period, answer) values ($1, $2, $3::date, $4::jsonb)
     on conflict (user_id, question_id, period) do update set answer = excluded.answer, answered_at = now()`,
    [userId, questionId, period, JSON.stringify(answer)],
  );
}

/** 포인트는 complete_survey()만 쌓는다. 이번에 실제로 쌓인 금액(일일 상한 반영)은 원장에서 읽는다 */
async function completeSurvey(db: Db, userId: string, code: SurveyCode): Promise<number> {
  const { rows } = await db.query<{ reward: number }>(`select complete_survey($1, $2) as reward`, [userId, code]);
  if (!rows[0]?.reward) return 0;
  const led = await db.query<{ amount: number }>(
    `select amount from points_ledger where user_id = $1 and ref_type = 'survey' and ref_id = $2 order by id desc limit 1`,
    [userId, code],
  );
  return led.rows[0]?.amount ?? 0;
}

async function savePreferences(db: Db, userId: string, prefs: LifePreferences, climateCard: boolean | undefined): Promise<void> {
  await db.query(
    `insert into user_preferences (user_id, max_travel, monthly_budget, time_slot, weekday_pref, crowd_tolerance,
                                   talk_tolerance, stay_length, benefits, has_climate_card)
     values ($1, $2, $3, $4, $5, $6, $7, $8, $9::text[], coalesce($10::boolean, false))
     on conflict (user_id) do update set
       max_travel = excluded.max_travel, monthly_budget = excluded.monthly_budget, time_slot = excluded.time_slot,
       weekday_pref = excluded.weekday_pref, crowd_tolerance = excluded.crowd_tolerance,
       talk_tolerance = excluded.talk_tolerance, stay_length = excluded.stay_length, benefits = excluded.benefits,
       has_climate_card = coalesce($10::boolean, user_preferences.has_climate_card), updated_at = now()`,
    [
      userId,
      prefs.maxTravel,
      prefs.monthlyBudget,
      prefs.timeSlot,
      prefs.weekdayPref,
      prefs.crowdTolerance,
      prefs.talkTolerance,
      prefs.stayLength,
      prefs.benefits,
      climateCard ?? null,
    ],
  );
}

/** db는 트랜잭션. MBTI는 PUT /api/mbti로만 저장한다 */
export async function saveSurvey(db: Db, userId: string, code: SurveyCode, body: SaveSurveyRequest): Promise<SaveSurveyResponse> {
  if (code === 'mbti') throw new HttpError('BAD_REQUEST');
  const { survey, questions } = await loadSurvey(db, code);
  const byCode = new Map(questions.map((q) => [q.code, q]));
  for (const [qCode, answer] of Object.entries(body.answers)) {
    const q = byCode.get(qCode);
    if (!q) throw new HttpError('BAD_REQUEST');
    assertAnswer(q, answer);
  }
  let climateCard: boolean | undefined;
  if (body.toggles !== undefined) {
    if (code !== 'life') throw new HttpError('BAD_REQUEST');
    const toggles = new Set(questions.flatMap((q) => q.options.filter((o) => o.toggle).map((o) => o.value)));
    if (!body.toggles.every((t) => toggles.has(t))) throw new HttpError('BAD_REQUEST');
    climateCard = body.toggles.includes('climate_card');
  }

  for (const [qCode, answer] of Object.entries(body.answers)) {
    const q = byCode.get(qCode);
    if (q) await upsertAnswer(db, userId, q.id, survey.period, answer);
  }

  if (code === 'life') {
    const all = await myAnswers(db, userId, code, survey.period);
    await savePreferences(db, userId, lifePreferences(all), climateCard);
  }

  let awarded = 0;
  if (body.complete) {
    if (code === 'status_check') {
      // 상태 체크는 3문항을 모두 골라야 완료 (점수·판정은 하지 않는다)
      const all = await myAnswers(db, userId, code, survey.period);
      if (!questions.every((q) => all[q.code] !== undefined)) throw new HttpError('BAD_REQUEST');
    }
    awarded = await completeSurvey(db, userId, code);
  }
  return { completed: await isCompleted(db, userId, code, survey.period), awarded };
}

function toMbtiResult(r: { mbti_type: string; source: 'test' | 'manual'; axis_scores: unknown; updated_at: Date }): MbtiResult {
  const scores: MbtiAxisScores = {};
  if (r.axis_scores && typeof r.axis_scores === 'object') {
    for (const [k, v] of Object.entries(r.axis_scores as Record<string, unknown>)) {
      if (typeof v === 'number' && Number.isInteger(v) && (Object.values(mbtiAxisLetters).flat() as string[]).includes(k)) {
        scores[k as MbtiLetter] = v;
      }
    }
  }
  return { type: r.mbti_type, source: r.source, axisScores: scores, updatedAt: iso(r.updated_at) };
}

/** db는 트랜잭션. 다시 하거나 직접 고쳐도 결과만 바뀌고 포인트는 complete_survey가 1회만 */
export async function saveMbti(db: Db, userId: string, body: SaveMbtiRequest): Promise<SaveMbtiResponse> {
  let type: string;
  let axisScores: Record<string, number> = {};
  if (body.source === 'test') {
    const { survey, questions } = await loadSurvey(db, 'mbti');
    if (Object.keys(body.answers).length !== questions.length) throw new HttpError('BAD_REQUEST');
    const picks: { axis: MbtiAxis; value: MbtiLetter }[] = [];
    for (const q of questions) {
      const value = body.answers[q.code];
      if (!value || !q.mbtiAxis || !q.options.some((o) => o.value === value)) throw new HttpError('BAD_REQUEST');
      picks.push({ axis: q.mbtiAxis, value });
    }
    const scored = scoreMbti(picks);
    if (!scored) throw new HttpError('BAD_REQUEST');
    type = scored.type;
    axisScores = scored.axisScores;
    for (const q of questions) await upsertAnswer(db, userId, q.id, survey.period, body.answers[q.code] ?? null);
  } else {
    type = body.type;
  }

  const { rows } = await db.query<{ mbti_type: string; source: 'test' | 'manual'; axis_scores: unknown; updated_at: Date }>(
    `insert into mbti_results (user_id, mbti_type, source, axis_scores) values ($1, $2, $3, $4::jsonb)
     on conflict (user_id) do update set mbti_type = excluded.mbti_type, source = excluded.source,
       axis_scores = excluded.axis_scores, updated_at = now()
     returning mbti_type, source, axis_scores, updated_at`,
    [userId, type, body.source, JSON.stringify(axisScores)],
  );
  const row = rows[0];
  if (!row) throw new HttpError('INTERNAL');
  const awarded = await completeSurvey(db, userId, 'mbti');
  return { ...toMbtiResult(row), awarded };
}

// ---------------------------------------------------------------------------
// 첫 화면 선택값 (profiles.today_mode · interests)
// ---------------------------------------------------------------------------

export async function getProfilePrefs(db: Db, userId: string): Promise<ProfilePrefsResponse> {
  const p = await db.query<{
    today_mode: number;
    interests: string[] | null;
    mbti_done: boolean;
    life_done: boolean;
    status_done: boolean;
  }>(
    `select p.today_mode, p.interests,
            exists (select 1 from survey_completions where user_id = p.id and survey_code = 'mbti') as mbti_done,
            exists (select 1 from survey_completions where user_id = p.id and survey_code = 'life') as life_done,
            exists (select 1 from survey_completions where user_id = p.id and survey_code = 'status_check'
                      and period = date_trunc('month', seoul_today())::date) as status_done
       from profiles p where p.id = $1 and p.deleted_at is null`,
    [userId],
  );
  const r = p.rows[0];
  if (!r) throw new HttpError('NOT_FOUND');
  const m = await db.query<{ mbti_type: string; source: 'test' | 'manual'; axis_scores: unknown; updated_at: Date }>(
    `select mbti_type, source, axis_scores, updated_at from mbti_results where user_id = $1`,
    [userId],
  );
  const mbti = m.rows[0] ? toMbtiResult(m.rows[0]) : null;
  return {
    todayMode: r.today_mode,
    interests: (r.interests ?? []).filter((i): i is Interest => Interest.safeParse(i).success),
    mbti,
    surveys: { mbti: r.mbti_done || mbti !== null, life: r.life_done, statusCheckThisMonth: r.status_done },
  };
}

export async function updateProfilePrefs(db: Db, userId: string, body: UpdateProfileRequest): Promise<ProfilePrefsResponse> {
  const interests = body.interests ? [...new Set(body.interests)] : null;
  const { rowCount } = await db.query(
    `update profiles set today_mode = coalesce($2::smallint, today_mode), interests = coalesce($3::text[], interests)
      where id = $1 and deleted_at is null`,
    [userId, body.todayMode ?? null, interests],
  );
  if (!rowCount) throw new HttpError('NOT_FOUND');
  return getProfilePrefs(db, userId);
}

// ---------------------------------------------------------------------------
// 기관 설문 집계 (집계 뷰 · 5명 미만 null). db는 setAuthClaims(운영자) 된 트랜잭션
// ---------------------------------------------------------------------------

export async function getAdminSurveys(db: Db, op: Operator): Promise<AdminSurveysResponse> {
  const head = await db.query<{ month: string; mbti_users: number | null; life_completed: number | null; status_month: number | null }>(
    `select date_trunc('month', seoul_today())::date::text as month,
            (select k_anon(count(*))::int from mbti_results m join profiles p on p.id = m.user_id
              where p.org_id = $1 and p.deleted_at is null) as mbti_users,
            (select k_anon(count(*))::int from survey_completions c join profiles p on p.id = c.user_id
              where p.org_id = $1 and p.deleted_at is null and c.survey_code = 'life') as life_completed,
            (select k_anon(count(*))::int from survey_completions c join profiles p on p.id = c.user_id
              where p.org_id = $1 and p.deleted_at is null and c.survey_code = 'status_check'
                and c.period = date_trunc('month', seoul_today())::date) as status_month`,
    [op.orgId],
  );
  const axes = await db.query<{ axis: string; letter: string; users: number | null }>(
    `select axis, letter, users::int as users from v_org_mbti_axes where org_id = $1`,
    [op.orgId],
  );
  const questions = await db.query<{ survey_code: 'life' | 'status_check'; code: string; prompt: string; options: unknown }>(
    `select survey_code, code, prompt, options from survey_questions
      where survey_code in ('life', 'status_check') and not multi
      order by case survey_code when 'life' then 0 else 1 end, ord`,
  );
  const answers = await db.query<{ survey_code: string; question: string; answer: string | null; users: number | null }>(
    `select survey_code, question, answer, users::int as users from v_org_survey_answers
      where org_id = $1
        and ((survey_code = 'life' and period = '1900-01-01'::date)
          or (survey_code = 'status_check' and period = date_trunc('month', seoul_today())::date))`,
    [op.orgId],
  );

  const axisUsers = new Map(axes.rows.map((r) => [`${r.axis}:${r.letter}`, r.users]));
  const answerUsers = new Map(answers.rows.map((r) => [`${r.survey_code}:${r.question}:${r.answer}`, r.users]));
  const h = head.rows[0];
  return {
    month: h?.month ?? '',
    totals: {
      mbtiUsers: h?.mbti_users ?? null,
      lifeCompleted: h?.life_completed ?? null,
      statusCheckThisMonth: h?.status_month ?? null,
    },
    mbtiAxes: MbtiAxis.options.map((axis) => {
      const letters = mbtiAxisLetters[axis];
      const users = suppressComplement(letters.map((letter) => axisUsers.get(`${axis}:${letter}`) ?? null));
      return { axis, letters: letters.map((letter, i) => ({ letter, users: users[i] ?? null })) };
    }),
    questions: questions.rows.map((q) => {
      const parsed = Options.safeParse(q.options);
      const options = (parsed.success ? parsed.data : []).filter((o) => !o.toggle);
      const users = suppressComplement(options.map((o) => answerUsers.get(`${q.survey_code}:${q.code}:${o.value}`) ?? null));
      return {
        surveyCode: q.survey_code,
        code: q.code,
        prompt: q.prompt,
        options: options.map((o, i) => ({ value: o.value, label: o.label, users: users[i] ?? null })),
      };
    }),
  };
}

/**
 * 보조 숨김: 한 묶음(축·문항) 안에서 숨긴 칸(null = 5명 미만 또는 응답 없음)이 정확히 1개면
 * 합계(응답자 수)에서 빼서 되짚을 수 있으므로, 보이는 칸 중 가장 작은 칸도 함께 숨긴다.
 * 숨긴 칸이 0개이거나 2개 이상이면 그대로.
 */
export function suppressComplement(values: readonly (number | null)[]): (number | null)[] {
  const out = [...values];
  if (out.filter((v) => v === null).length !== 1) return out;
  let min = -1;
  out.forEach((v, i) => {
    if (v !== null && (min < 0 || v < (out[min] as number))) min = i;
  });
  if (min >= 0) out[min] = null;
  return out;
}
