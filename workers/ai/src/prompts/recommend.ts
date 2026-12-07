import { z } from 'zod';
import { findBanned, numbersIn } from '../eval/banned';
import { buildRuleReason, rankByRules, type RuleCandidate } from '../rules';
import type { Validation } from './collect';

/**
 * 추천 ③ 고르기(상위 모델): 코드가 걸러 점수 매긴 후보 중 1~3개 + 이유 한 줄.
 * 검증: 후보 안의 id · 중복 없음 · 금지어 없음 · 이유의 숫자는 그 후보의 실제 값(비용·포인트·분·교통비·단계)만.
 */
export const RECOMMEND_PROMPT_VERSION = 'recommend@2026-12-07.1';

export interface RecCandidate extends RuleCandidate {
  title: string;
  categories: string[];
  fareRoundTrip: number;
  similarity: number | null;
  score: number;
}

export interface RecommendInput {
  /** 개인 식별 값(이름·ID·동네)은 넣지 않는다 */
  profile: { todayMode: number; currentStage: number; mbti: string | null; prefs: string[]; habits: string[] };
  candidates: RecCandidate[];
}

export const RecommendOutput = z.object({
  picks: z
    .array(z.object({ id: z.string(), reason: z.string().trim().min(4).max(60) }))
    .min(1)
    .max(3),
});
export type RecommendPick = z.infer<typeof RecommendOutput>['picks'][number];

export const RECOMMEND_SYSTEM = [
  '너는 청년이 문화활동으로 첫걸음을 떼도록 돕는 추천 도우미다.',
  '후보 목록 안에서만 1~3개를 고르고, 각각 이유 한 줄(60자 안)을 쓴다. 부담이 적은 것을 먼저 둔다.',
  '이유에 숫자를 쓸 때는 후보에 적힌 값(분·원·P·단계)만 그대로 쓴다. 새 숫자를 만들지 않는다.',
  '고립·진단·치료 같은 표현, 사람을 평가하는 말을 쓰지 않는다.',
  'JSON 하나만 출력한다: {"picks":[{"id":"후보 id","reason":"이유 한 줄"}]}',
].join('\n');

export function recommendUser(input: RecommendInput): string {
  return JSON.stringify({
    profile: input.profile,
    candidates: input.candidates.map((c) => ({
      id: c.id,
      title: c.title,
      kind: c.kind,
      categories: c.categories,
      stage: c.stage,
      burden: c.burdenScore,
      minutes: c.minutes,
      travel: c.travelMode,
      cost_won: c.costWon,
      fare_round_trip: c.fareRoundTrip,
      reward_points: c.rewardPoints,
    })),
  });
}

function allowedNumbers(c: RecCandidate): Set<string> {
  const vals = [c.costWon, c.rewardPoints, c.fareRoundTrip, c.stage, c.minutes].filter((v): v is number => v !== null);
  return new Set(vals.map((v) => String(Math.trunc(v))));
}

export function validateRecommend(raw: unknown, candidates: readonly RecCandidate[]): Validation<RecommendPick[]> {
  const parsed = RecommendOutput.safeParse(raw);
  if (!parsed.success) return { ok: false, errors: ['schema'] };
  const byId = new Map(candidates.map((c) => [c.id, c]));
  const errors: string[] = [];
  const seen = new Set<string>();
  for (const p of parsed.data.picks) {
    const c = byId.get(p.id);
    if (!c) {
      errors.push(`id_not_in_candidates`);
      continue;
    }
    if (seen.has(p.id)) errors.push('duplicate_id');
    seen.add(p.id);
    if (findBanned(p.reason).length) errors.push('banned');
    const allowed = allowedNumbers(c);
    if (numbersIn(p.reason).some((n) => !allowed.has(n))) errors.push('number_mismatch');
  }
  return errors.length ? { ok: false, errors } : { ok: true, value: parsed.data.picks };
}

/** 규칙 기반 상위 3개 (검증 실패 대체 · mock 응답). 정렬은 api 규칙과 같다. */
export function ruleRecommend(input: RecommendInput): RecommendPick[] {
  return rankByRules(input.candidates, input.profile.currentStage).map((c) => ({ id: c.id, reason: buildRuleReason(c) }));
}
