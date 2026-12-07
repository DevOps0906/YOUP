import { permissionLevel, runAgent, type AgentDeps, type AgentRun } from '../agents/orchestrator';
import { withTx } from '../db';
import { toVectorLiteral } from '../providers/embeddings';
import { extractJson } from '../providers/llm';
import {
  RECOMMEND_PROMPT_VERSION,
  RECOMMEND_SYSTEM,
  recommendUser,
  ruleRecommend,
  validateRecommend,
  type RecCandidate,
  type RecommendInput,
  type RecommendPick,
} from '../prompts/recommend';
import { KIND_LABEL, combinedScore, habitAlpha, habitScore, traitScore } from '../rules';

/**
 * 추천 (매일 06:00 · 상위 모델 · L0). 기획서 9장 RAG 흐름:
 *  입력 모으기 → ① candidate_events()(코드) → ② 취향 임베딩 유사도(pgvector) → 가중치(코드)
 *  → ③ LLM 고르기 + 이유 한 줄 → 검증(코드) → 실패하면 규칙 상위 3개 → recommendations 저장.
 * LLM에는 이름·ID·동네 같은 개인 식별 값을 보내지 않는다.
 */
const BATCH = 50;
const MAX_CANDIDATES = 20;

const PREF_TEXT: Record<string, Record<string, string>> = {
  max_travel: { walk15: '걸어서 15분 안', bus1: '버스 한 번', any: '거리 상관없음' },
  crowd_tolerance: { ok: '사람 많아도 괜찮음', small: '10명 안쪽', quiet: '한산한 곳' },
  talk_tolerance: { ok: '대화 괜찮음', greeting: '짧은 인사 정도', none: '말 안 해도 되는 곳' },
  stay_length: { '30m': '30분 안', '1-2h': '1~2시간', half: '반나절' },
};

interface UserRow {
  id: string;
  today_mode: number;
  current_stage: number;
  interests: string[];
  mbti_type: string | null;
  max_travel: string | null;
  crowd_tolerance: string | null;
  talk_tolerance: string | null;
  stay_length: string | null;
  monthly_budget: number | null;
}

interface CandRow {
  id: string;
  similarity: number | null;
  fare_round_trip: number | null;
  minutes: number | null;
  title: string;
  kind: string;
  categories: string[];
  stage: number;
  burden_score: number | null;
  cost_won: number;
  reward_points: number;
  travel_mode: string | null;
}

export interface Plan {
  userId: string;
  model: string;
  viaLlm: boolean;
  picks: Array<{ eventId: string; rank: number; reason: string; score: number }>;
}

/** 게시 행사 중 임베딩이 없거나 모델이 바뀐 것만 다시 만든다 */
export async function ensureEventEmbeddings(deps: AgentDeps, run: AgentRun): Promise<number> {
  const { rows } = await deps.db.query<{ id: string; title: string; kind: string; categories: string[] }>(
    `select e.id, e.title, e.kind::text as kind, e.categories
       from events e left join event_embeddings ee on ee.event_id = e.id
      where e.status = 'published' and (ee.event_id is null or ee.model <> $1)
      order by e.id
      limit 500`,
    [deps.embeddings.model],
  );
  for (let i = 0; i < rows.length; i += BATCH) {
    const batch = rows.slice(i, i + BATCH);
    const res = await deps.embeddings.embed(batch.map((e) => [e.title, KIND_LABEL[e.kind] ?? e.kind, ...e.categories].join(' ')));
    run.track({ tokens: res.tokens, costWon: res.costWon });
    for (const [j, e] of batch.entries()) {
      await deps.db.query(
        `insert into event_embeddings (event_id, embedding, model) values ($1, $2::vector, $3)
         on conflict (event_id) do update set embedding = excluded.embedding, model = excluded.model, updated_at = now()`,
        [e.id, toVectorLiteral(res.vectors[j]!), deps.embeddings.model],
      );
    }
  }
  return rows.length;
}

function profileText(u: UserRow, kindCounts: Record<string, number>, liked: string[]): string {
  return [...u.interests, ...Object.keys(kindCounts).map((k) => KIND_LABEL[k] ?? k), ...liked].join(' ').trim();
}

async function planForUser(deps: AgentDeps, run: AgentRun, u: UserRow): Promise<Plan> {
  const { db } = deps;
  const habit = await db.query<{ kind: string; n: number }>(
    `select e.kind::text as kind, count(*)::int as n from checkins c join events e on e.id = c.event_id
      where c.user_id = $1 and c.status = 'ok' and c.local_date > seoul_today() - 28
      group by e.kind`,
    [u.id],
  );
  const kindCounts = Object.fromEntries(habit.rows.map((r) => [r.kind, r.n]));
  const total = habit.rows.reduce((s, r) => s + r.n, 0);
  const likedRows = await db.query<{ title: string; categories: string[] }>(
    `select e.title, e.categories from feedback f join events e on e.id = f.event_id
      where f.user_id = $1 and f.choice = 'good' order by f.created_at desc limit 5`,
    [u.id],
  );
  const liked = likedRows.rows.flatMap((r) => [r.title, ...r.categories]);

  // ② 취향 임베딩 갱신 (관심사 · 습관 · 좋았던 활동)
  const taste = profileText(u, kindCounts, liked);
  if (taste) {
    const emb = await deps.embeddings.embed([taste]);
    run.track({ tokens: emb.tokens, costWon: emb.costWon });
    await db.query(
      `insert into user_taste_embeddings (user_id, embedding) values ($1, $2::vector)
       on conflict (user_id) do update set embedding = excluded.embedding, updated_at = now()`,
      [u.id, toVectorLiteral(emb.vectors[0]!)],
    );
  }

  // ① 걸러내기 (DB 함수) + 오늘의 방식 상한(명세 02: 방식 N → N단계까지)
  const cands = await db.query<CandRow>(
    `select c.event_id as id, c.similarity, c.fare_round_trip, c.minutes,
            e.title, e.kind::text as kind, e.categories, e.stage, e.burden_score, e.cost_won, e.reward_points,
            te.mode::text as travel_mode
       from candidate_events($1) c
       join events e on e.id = c.event_id
       join profiles pr on pr.id = $1
       left join travel_estimates te on te.venue_id = e.venue_id and te.neighborhood_id = pr.neighborhood_id`,
    [u.id],
  );
  let rows = cands.rows.filter((c) => c.stage <= u.today_mode);
  if (rows.length === 0) {
    const fb = await db.query<CandRow>(
      `select e.id, null::real as similarity, 0 as fare_round_trip, null::int as minutes,
              e.title, e.kind::text as kind, e.categories, e.stage, e.burden_score, e.cost_won, e.reward_points,
              'online' as travel_mode
         from events e
        where e.status = 'published' and e.kind = 'online' and e.stage = 0
          and (e.is_ongoing or coalesce(e.ends_at, e.starts_at) >= now())
          and not exists (select 1 from activity_log a where a.user_id = $1 and a.event_id = e.id and a.type = 'dismiss')
        order by e.burden_score asc nulls last, e.id
        limit 1`,
      [u.id],
    );
    rows = fb.rows;
  }
  if (rows.length === 0) return { userId: u.id, model: 'rules', viaLlm: false, picks: [] };

  // 가중치 (코드)
  const alpha = habitAlpha(total);
  const candidates: RecCandidate[] = rows
    .map((r) => {
      const base = {
        id: r.id,
        title: r.title,
        kind: r.kind,
        categories: r.categories,
        stage: r.stage,
        burdenScore: r.burden_score,
        minutes: r.travel_mode && r.travel_mode !== 'online' ? r.minutes : null,
        travelMode: r.travel_mode,
        costWon: r.cost_won,
        rewardPoints: r.reward_points,
        fareRoundTrip: r.fare_round_trip ?? 0,
        similarity: r.similarity,
      };
      const trait = traitScore(base, { mbti: u.mbti_type, todayMode: u.today_mode });
      return { ...base, score: combinedScore(r.similarity, trait, habitScore(r.kind, kindCounts, total), alpha) };
    })
    .sort((a, b) => b.score - a.score || a.id.localeCompare(b.id))
    .slice(0, MAX_CANDIDATES);

  const prefs = (['max_travel', 'crowd_tolerance', 'talk_tolerance', 'stay_length'] as const)
    .map((k) => (u[k] ? PREF_TEXT[k]?.[u[k]] : undefined))
    .filter((s): s is string => Boolean(s));
  if (u.monthly_budget !== null) prefs.push(u.monthly_budget === 0 ? '무료만' : `월 예산 ${u.monthly_budget}원 안`);
  const input: RecommendInput = {
    profile: {
      todayMode: u.today_mode,
      currentStage: u.current_stage,
      mbti: u.mbti_type,
      prefs,
      habits: Object.entries(kindCounts).map(([k, n]) => `${KIND_LABEL[k] ?? k} ${n}번`),
    },
    candidates,
  };

  // ③ 고르기 (LLM) → 검증 → 실패하면 규칙
  let picks: RecommendPick[] | null = null;
  let model = `rules@${RECOMMEND_PROMPT_VERSION}`;
  try {
    const res = await run.llm.complete({
      tier: 'large',
      promptVersion: RECOMMEND_PROMPT_VERSION,
      system: RECOMMEND_SYSTEM,
      user: recommendUser(input),
      maxTokens: 400,
      mock: () => JSON.stringify({ picks: ruleRecommend(input) }),
    });
    const v = validateRecommend(extractJson(res.text), candidates);
    if (v.ok) {
      picks = v.value;
      model = res.model;
    }
  } catch {
    // LLM 실패·월 상한 → 규칙 기반
  }
  const viaLlm = picks !== null;
  const final = picks ?? ruleRecommend(input);
  const byId = new Map(candidates.map((c) => [c.id, c]));
  return {
    userId: u.id,
    model,
    viaLlm,
    picks: final.map((p, i) => ({ eventId: p.id, rank: i + 1, reason: p.reason, score: byId.get(p.id)?.score ?? 0 })),
  };
}

export interface RecommendResult {
  summary: string;
  users: number;
  viaLlm: number;
  fallback: number;
  saved: number;
}

export async function recommendJob(
  deps: AgentDeps,
  opts: { userIds?: string[]; limit?: number } = {},
): Promise<RecommendResult & { runId: number }> {
  return runAgent(deps, 'recommender', async (run) => {
    const { db } = deps;
    if ((await permissionLevel(db, 'recommender', 'recommendations.generate')) === null) {
      await run.act({ action: 'recommendations.generate', orgId: null, targetType: 'recommendations', targetId: null });
      return { summary: '권한 없음: 추천을 만들지 않았어요', users: 0, viaLlm: 0, fallback: 0, saved: 0 };
    }
    await ensureEventEmbeddings(deps, run);

    const users = await db.query<UserRow>(
      `select p.id, p.today_mode, p.current_stage, p.interests, m.mbti_type::text as mbti_type,
              up.max_travel, up.crowd_tolerance, up.talk_tolerance, up.stay_length, up.monthly_budget
         from profiles p
         left join mbti_results m on m.user_id = p.id
         left join user_preferences up on up.user_id = p.id
        where p.deleted_at is null and ($1::uuid[] is null or p.id = any($1::uuid[]))
        order by p.id
        limit $2`,
      [opts.userIds ?? null, opts.limit ?? 5000],
    );

    const plans: Plan[] = [];
    for (const u of users.rows) plans.push(await planForUser(deps, run, u));
    const viaLlm = plans.filter((p) => p.viaLlm).length;
    let saved = 0;

    // L0: 바로 저장 (실행 1번 = 감사 1행, 개인 ID는 감사 detail에 넣지 않는다)
    await run.act({
      action: 'recommendations.generate',
      orgId: null,
      targetType: 'recommendations',
      targetId: null,
      detail: { users: plans.length, viaLlm, fallback: plans.length - viaLlm },
      execute: async () => {
        for (const plan of plans) {
          if (plan.picks.length === 0) continue;
          await withTx(db, async (tx) => {
            await tx.query(`delete from recommendations where user_id = $1 and rec_date = seoul_today()`, [plan.userId]);
            for (const p of plan.picks) {
              await tx.query(
                `insert into recommendations (user_id, rec_date, rank, event_id, reason, score, model)
                 values ($1, seoul_today(), $2, $3, $4, $5, $6)`,
                [plan.userId, p.rank, p.eventId, p.reason, p.score, plan.model],
              );
            }
          });
          saved++;
        }
      },
    });

    return {
      summary: `${plans.length}명 추천 생성 · LLM 통과 ${viaLlm}명 · 규칙 대체 ${plans.length - viaLlm}명`,
      users: plans.length,
      viaLlm,
      fallback: plans.length - viaLlm,
      saved,
    };
  });
}
