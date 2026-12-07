/**
 * 코드 영역 규칙 (LLM 없음): 규칙 정렬 · 이유 한 줄 · 가중치.
 * 정렬과 이유 문장은 apps/api `recommend-rules.ts`와 같은 규칙이다(앱은 워커를 import하지 않으므로 같은 내용을 둔다).
 */
export interface RuleCandidate {
  id: string;
  kind: string;
  stage: number;
  burdenScore: number | null;
  minutes: number | null;
  travelMode: string | null;
  costWon: number;
  rewardPoints: number;
}

const UNKNOWN_BURDEN = 99;

export function rankByRules<T extends RuleCandidate>(candidates: readonly T[], currentStage: number, limit = 3): T[] {
  return [...candidates]
    .sort(
      (a, b) =>
        Math.abs(a.stage - currentStage) - Math.abs(b.stage - currentStage) ||
        (a.burdenScore ?? UNKNOWN_BURDEN) - (b.burdenScore ?? UNKNOWN_BURDEN) ||
        (a.minutes ?? 0) - (b.minutes ?? 0) ||
        a.id.localeCompare(b.id),
    )
    .slice(0, limit);
}

export const KIND_LABEL: Record<string, string> = {
  online: '온라인',
  exhibition: '전시',
  performance: '공연',
  class: '클래스',
  walk_mission: '걷기 미션',
  book: '책',
  volunteer: '봉사',
  civic: '시민 참여',
  job_experience: '직업 체험',
  other: '기타',
};

const MODE_LABEL: Record<string, string> = { walk: '걸어서', bus: '버스', subway: '지하철', transfer: '대중교통' };

export function formatNumber(n: number): string {
  return String(Math.trunc(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

/** 예: "걸어서 8분 · 무료 · +500P" */
export function buildRuleReason(c: Pick<RuleCandidate, 'kind' | 'minutes' | 'travelMode' | 'costWon' | 'rewardPoints'>): string {
  const parts: string[] = [];
  if (c.kind === 'online' || c.travelMode === 'online') parts.push('온라인');
  else if (c.travelMode && c.minutes !== null && MODE_LABEL[c.travelMode]) parts.push(`${MODE_LABEL[c.travelMode]} ${c.minutes}분`);
  parts.push(c.costWon === 0 ? '무료' : `${formatNumber(c.costWon)}원`);
  if (c.rewardPoints > 0) parts.push(`+${formatNumber(c.rewardPoints)}P`);
  return parts.join(' · ');
}

/** 습관 가중치 α = min(활동 수 / 5, 1) (기획서 9장) */
export function habitAlpha(activityCount: number): number {
  return Math.min(Math.max(activityCount, 0) / 5, 1);
}

export interface TraitInput {
  mbti: string | null;
  todayMode: number;
}

/** 성향 점수 0~1: I는 부담도 낮을수록, E는 사람과 함께하는 활동(부담도 높을수록) 조금 더. 오늘의 방식 안쪽이면 가산. */
export function traitScore(c: Pick<RuleCandidate, 'stage' | 'burdenScore'>, t: TraitInput): number {
  const burden = Math.min(Math.max(c.burdenScore ?? 4, 0), 8) / 8;
  let s = 0.5;
  if (t.mbti?.startsWith('I')) s += 0.3 * (1 - burden);
  else if (t.mbti?.startsWith('E')) s += 0.3 * burden;
  s += c.stage <= t.todayMode ? 0.2 : -0.2;
  return Math.min(Math.max(s, 0), 1);
}

/** 습관 점수 0~1: 최근 4주 같은 종류 참여 비율 */
export function habitScore(kind: string, kindCounts: Readonly<Record<string, number>>, total: number): number {
  return total > 0 ? (kindCounts[kind] ?? 0) / total : 0;
}

/** 점수 = 유사도 + (1-α)·성향 + α·습관 */
export function combinedScore(similarity: number | null, trait: number, habit: number, alpha: number): number {
  return (similarity ?? 0) + (1 - alpha) * trait + alpha * habit;
}
