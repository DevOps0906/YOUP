import { describe, expect, it } from 'vitest';
import { buildRuleReason, rankByRules, type RuleCandidate } from './recommend-rules';

const c = (id: string, over: Partial<RuleCandidate>): RuleCandidate => ({
  id,
  title: id,
  kind: 'exhibition',
  stage: 1,
  burdenScore: 2,
  minutes: 10,
  travelMode: 'walk',
  costWon: 0,
  rewardPoints: 500,
  ...over,
});

describe('규칙 정렬', () => {
  it('단계 거리 → 부담도 → 이동 시간 순, 상위 3개', () => {
    const list = [
      c('far-stage', { stage: 3, burdenScore: 0, minutes: 1 }),
      c('heavy', { stage: 1, burdenScore: 5, minutes: 1 }),
      c('slow', { stage: 1, burdenScore: 1, minutes: 30 }),
      c('best', { stage: 1, burdenScore: 1, minutes: 5 }),
      c('lower-stage', { stage: 0, burdenScore: 0, minutes: 0 }),
    ];
    expect(rankByRules(list, 1).map((x) => x.id)).toEqual(['best', 'slow', 'heavy']);
  });

  it('부담도 모름은 뒤로, 입력 배열은 바꾸지 않는다', () => {
    const list = [c('unknown', { burdenScore: null }), c('known', { burdenScore: 8 })];
    expect(rankByRules(list, 1).map((x) => x.id)).toEqual(['known', 'unknown']);
    expect(list.map((x) => x.id)).toEqual(['unknown', 'known']);
  });
});

describe('이유 한 줄', () => {
  it('걸어서 · 무료 · 포인트', () => {
    expect(buildRuleReason({ kind: 'exhibition', travelMode: 'walk', minutes: 8, costWon: 0, rewardPoints: 500 })).toBe('걸어서 8분 · 무료 · +500P');
  });

  it('버스 · 유료 · 천 단위 쉼표', () => {
    expect(buildRuleReason({ kind: 'class', travelMode: 'bus', minutes: 15, costWon: 12000, rewardPoints: 1000 })).toBe('버스 15분 · 12,000원 · +1,000P');
  });

  it('온라인 · 이동 정보 없음', () => {
    expect(buildRuleReason({ kind: 'online', travelMode: null, minutes: 0, costWon: 0, rewardPoints: 100 })).toBe('온라인 · 무료 · +100P');
    expect(buildRuleReason({ kind: 'book', travelMode: null, minutes: null, costWon: 0, rewardPoints: 0 })).toBe('무료');
  });

  it('진단·낙인 표현을 쓰지 않는다', () => {
    const text = buildRuleReason({ kind: 'exhibition', travelMode: 'transfer', minutes: 40, costWon: 3000, rewardPoints: 300 });
    for (const word of ['고립', '은둔', '우울', '진단']) expect(text).not.toContain(word);
  });
});
