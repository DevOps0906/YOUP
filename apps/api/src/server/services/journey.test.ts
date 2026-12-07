import { describe, expect, it } from 'vitest';
import { nextStepCopy, nextStepReason, planNextStep, roundTripFare, travelUnavailableReason, type NextCandidate } from './journey';

describe('왕복 교통비 (명세 06)', () => {
  it('버스·지하철·환승은 캐시 값 그대로', () => {
    expect(roundTripFare('bus', 3000, false)).toBe(3000);
    expect(roundTripFare('subway', 3100, false)).toBe(3100);
    expect(roundTripFare('transfer', 3600, false)).toBe(3600);
  });
  it('기후동행카드가 있으면 대중교통 0원', () => {
    expect(roundTripFare('bus', 3000, true)).toBe(0);
    expect(roundTripFare('subway', 3100, true)).toBe(0);
    expect(roundTripFare('transfer', 3600, true)).toBe(0);
  });
  it('도보·온라인은 언제나 0원', () => {
    expect(roundTripFare('walk', 500, false)).toBe(0);
    expect(roundTripFare('online', 0, true)).toBe(0);
  });
  it('음수 캐시 값은 0으로', () => {
    expect(roundTripFare('bus', -1, false)).toBe(0);
  });
});

describe('이동 정보가 없는 이유', () => {
  const base = { kind: 'class', venueId: 'v', neighborhoodId: 'n', hasEstimate: true };
  it('온라인 → online (화면 생략)', () => {
    expect(travelUnavailableReason({ ...base, kind: 'online' })).toBe('online');
    expect(travelUnavailableReason({ ...base, venueId: null })).toBe('online');
  });
  it('동네 미설정 → no_neighborhood', () => {
    expect(travelUnavailableReason({ ...base, neighborhoodId: null })).toBe('no_neighborhood');
  });
  it('경로 캐시 없음 → no_estimate', () => {
    expect(travelUnavailableReason({ ...base, hasEstimate: false })).toBe('no_estimate');
  });
  it('모두 있으면 null', () => {
    expect(travelUnavailableReason(base)).toBeNull();
  });
});

const c = (id: string, stage: number, burdenScore: number | null = 1, minutes: number | null = 10): NextCandidate => ({
  id,
  stage,
  burdenScore,
  minutes,
});

describe('다음 걸음 (명세 09)', () => {
  const pool = [c('s0', 0), c('s1a', 1, 2), c('s1b', 1, 1), c('s2', 2), c('s3', 3)];

  it('좋았어요 2번(suggest_next) → 같은 단계 1 + 한 칸 위 1', () => {
    const plan = planNextStep({ choice: 'good', suggestNext: true, currentStage: 1, lastEventStage: 1, lastEventId: null, candidates: pool });
    expect(plan.case).toBe('step_up');
    expect(plan.items.map((i) => [i.role, i.candidate.stage])).toEqual([
      ['main', 1],
      ['alt', 2],
    ]);
    expect(plan.items[0]!.candidate.id).toBe('s1b'); // 부담 낮은 순
  });

  it('좋았어요 1번 → 같은 단계만', () => {
    const plan = planNextStep({ choice: 'good', suggestNext: false, currentStage: 1, lastEventStage: 1, lastEventId: null, candidates: pool });
    expect(plan.case).toBe('same');
    expect(plan.items.every((i) => i.candidate.stage === 1 && i.role === 'main')).toBe(true);
    expect(plan.items).toHaveLength(2);
  });

  it('조금 힘들었어요 → 한 단계 낮은 후보 (DB가 이미 낮춘 단계 기준)', () => {
    // 1단계에서 1단계 활동이 힘들었음 → submit_feedback이 current_stage를 0으로 낮춘 뒤
    const plan = planNextStep({ choice: 'hard', suggestNext: false, currentStage: 0, lastEventStage: 1, lastEventId: null, candidates: pool });
    expect(plan.case).toBe('easier');
    expect(plan.items.map((i) => i.candidate.stage)).toEqual([0]);
  });

  it('0단계에서 힘들었어요 → 0단계 유지', () => {
    const plan = planNextStep({ choice: 'hard', suggestNext: false, currentStage: 0, lastEventStage: 0, lastEventId: null, candidates: pool });
    expect(plan.items.every((i) => i.candidate.stage === 0)).toBe(true);
  });

  it('방금 다녀온 활동은 다시 권하지 않는다', () => {
    const plan = planNextStep({ choice: 'so_so', suggestNext: false, currentStage: 1, lastEventStage: 1, lastEventId: 's1b', candidates: pool });
    expect(plan.items.map((i) => i.candidate.id)).not.toContain('s1b');
  });

  it('같은 단계가 모자라면 한 칸 아래로 채운다 (위로는 채우지 않음)', () => {
    const plan = planNextStep({ choice: 'so_so', suggestNext: false, currentStage: 2, lastEventStage: 2, lastEventId: null, candidates: pool });
    expect(plan.items.map((i) => i.candidate.stage)).toEqual([2, 1]);
  });

  it('답이 없으면 none', () => {
    expect(planNextStep({ choice: null, suggestNext: false, currentStage: 1, lastEventStage: null, lastEventId: null, candidates: pool }).case).toBe('none');
  });

  it('후보가 없으면 빈 목록', () => {
    expect(planNextStep({ choice: 'good', suggestNext: true, currentStage: 1, lastEventStage: 1, lastEventId: null, candidates: [] }).items).toEqual([]);
  });

  it('이유 문장은 압박 없이, 한 칸 위는 선택이라고 말한다', () => {
    expect(nextStepReason('step_up', 2, 1)).toContain('골라도 돼요');
    expect(nextStepReason('easier', 0, 0)).toContain('부담이 적은');
    const copy = nextStepCopy('step_up', 'good', true);
    expect(copy.message).toContain('머물러도 괜찮아요');
    for (const text of [copy.headline, copy.message, nextStepCopy('easier', 'hard', false).message]) {
      expect(text).not.toMatch(/고립|해야|반드시/);
    }
  });
});
