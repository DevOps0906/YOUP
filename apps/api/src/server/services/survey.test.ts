import { describe, expect, it } from 'vitest';
import type { MbtiAxis, MbtiLetter } from '@youp/core/contracts/survey';
import { HttpError } from '../errors';
import { assertAnswer, lifePreferences, scoreMbti, suppressComplement } from './survey';

describe('suppressComplement (보조 숨김)', () => {
  it('숨긴 칸이 1개면 가장 작은 보이는 칸도 숨긴다 — 합계에서 역산 방지', () => {
    // MBTI 총 10명 = E 6 + I 숨김(4) → E도 숨김
    expect(suppressComplement([6, null])).toEqual([null, null]);
    expect(suppressComplement([12, null, 7, 9])).toEqual([12, null, null, 9]);
  });

  it('숨긴 칸이 0개거나 2개 이상이면 그대로', () => {
    expect(suppressComplement([6, 5])).toEqual([6, 5]);
    expect(suppressComplement([null, null, 8])).toEqual([null, null, 8]);
    expect(suppressComplement([null])).toEqual([null]);
    expect(suppressComplement([])).toEqual([]);
  });

  it('결과에서 숨긴 칸은 늘 0개 또는 2개 이상', () => {
    const cases: (number | null)[][] = [[null, 5], [5, null, 5], [9, 9, null], [null, 7, 7, 7]];
    for (const c of cases) {
      const hidden = suppressComplement(c).filter((v) => v === null).length;
      expect(hidden === 0 || hidden >= 2).toBe(true);
    }
  });
});

/** 기획서 10-1 문항 순서의 축 (1~12) */
const AXES: MbtiAxis[] = ['EI', 'SN', 'TF', 'JP', 'EI', 'SN', 'TF', 'JP', 'EI', 'SN', 'TF', 'JP'];
const picks = (letters: string) => [...letters].map((value, i) => ({ axis: AXES[i]!, value: value as MbtiLetter }));

describe('scoreMbti (축마다 2개 이상 고른 쪽)', () => {
  it('12문항 → 4글자 유형과 축별 개수', () => {
    // E S T J / I N F P / E N T P
    const r = scoreMbti(picks('ESTJINFPENTP'));
    expect(r?.type).toBe('ENTP');
    expect(r?.axisScores).toEqual({ E: 2, I: 1, S: 1, N: 2, T: 2, F: 1, J: 1, P: 2 });
  });

  it('한쪽만 3개면 그쪽', () => {
    expect(scoreMbti(picks('ISFPISFPISFP'))?.type).toBe('ISFP');
    expect(scoreMbti(picks('ENTJENTJENTJ'))?.type).toBe('ENTJ');
  });

  it('축마다 3문항이라 동점이 없다 (모든 조합에서 유형이 하나로 정해짐)', () => {
    const letters = AXES.map((a) => a.split('') as [MbtiLetter, MbtiLetter]);
    for (let mask = 0; mask < 1 << 12; mask++) {
      const p = letters.map(([a, b], i) => ({ axis: AXES[i]!, value: mask & (1 << i) ? b : a }));
      expect(scoreMbti(p)?.type).toMatch(/^[EI][SN][TF][JP]$/);
    }
  });

  it('축 개수가 맞지 않거나 축과 다른 글자면 null', () => {
    expect(scoreMbti(picks('ESTJINFPENT'))).toBeNull();
    expect(scoreMbti([{ axis: 'EI', value: 'S' }])).toBeNull();
    expect(scoreMbti([...picks('ESTJINFPENTP'), { axis: 'EI', value: 'E' }])).toBeNull();
  });
});

describe('lifePreferences (생활 설문 → 추천 선호)', () => {
  it('3번 거리 ‘걸어서 15분 안’ → max_travel walk15', () => {
    expect(lifePreferences({ distance: 'walk15' }).maxTravel).toBe('walk15');
  });

  it('건너뛴 문항은 상관없음(any 또는 조건 없음)', () => {
    expect(lifePreferences({})).toEqual({
      maxTravel: 'any',
      monthlyBudget: null,
      timeSlot: 'any',
      weekdayPref: 'any',
      crowdTolerance: null,
      talkTolerance: null,
      stayLength: null,
      benefits: [],
    });
    expect(lifePreferences({ distance: null, budget: null }).maxTravel).toBe('any');
  });

  it('예산·혜택·나머지 문항 정리', () => {
    const p = lifePreferences({
      budget: '10000',
      benefits: ['culture_art_pass', 'none'],
      time_slot: 'evening',
      weekday: 'weekend',
      crowd: 'quiet',
      talk: 'none',
      stay: '30m',
    });
    expect(p).toMatchObject({
      monthlyBudget: 10000,
      benefits: ['culture_art_pass'],
      timeSlot: 'evening',
      weekdayPref: 'weekend',
      crowdTolerance: 'quiet',
      talkTolerance: 'none',
      stayLength: '30m',
    });
    expect(lifePreferences({ budget: '0' }).monthlyBudget).toBe(0);
    expect(lifePreferences({ budget: 'more' }).monthlyBudget).toBeNull();
  });
});

describe('assertAnswer', () => {
  const single = {
    multi: false,
    options: [
      { value: 'walk15', label: '걸어서 15분 안' },
      { value: 'climate_card', label: '기후동행카드가 있어요', toggle: true },
    ],
  };
  const multi = { multi: true, options: [{ value: 'a', label: 'A' }, { value: 'b', label: 'B' }] };

  it('보기 안의 값·건너뜀(null)은 통과', () => {
    expect(() => assertAnswer(single, 'walk15')).not.toThrow();
    expect(() => assertAnswer(single, null)).not.toThrow();
    expect(() => assertAnswer(multi, ['a', 'b'])).not.toThrow();
  });

  it('보기 밖·토글 값·형식이 틀리면 BAD_REQUEST', () => {
    for (const [q, a] of [
      [single, 'far'],
      [single, 'climate_card'],
      [single, ['walk15']],
      [multi, 'a'],
      [multi, []],
      [multi, ['a', 'a']],
    ] as const) {
      expect(() => assertAnswer(q, a as never)).toThrow(HttpError);
    }
  });
});
