/**
 * 규칙 기반 오늘의 할 일 (LLM 없음).
 * 정렬: 단계가 current_stage와 가까운 순 → 부담도 낮은 순 → 이동 시간 짧은 순.
 * 이유 한 줄은 원문 값(이동·비용·포인트)만으로 만든다.
 */
export interface RuleCandidate {
  id: string;
  title: string;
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

const MODE_LABEL: Record<string, string> = {
  walk: '걸어서',
  bus: '버스',
  subway: '지하철',
  transfer: '대중교통',
};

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
