import { describe, expect, it } from 'vitest';
import { habitAlpha, traitScore } from '../rules';
import { loadFixtureNotices } from './collect';
import { burdenRubric, burdenScore, contentHash, parseNotice, ruleKind, stageFor } from './notice';

const [reading, knitting, online] = loadFixtureNotices().map((n) => n.rawText) as [string, string, string];

describe('공지 원문 → 값 (코드)', () => {
  it('일시 · 장소 · 비용 · 신청 · 정원', () => {
    expect(parseNotice(knitting)).toMatchObject({
      title: '손뜨개 컵받침 만들기',
      startsAt: '2026-12-20T14:00:00+09:00',
      endsAt: '2026-12-20T16:00:00+09:00',
      place: '[문화원] 2층 공방',
      costWon: 5000,
      requiresApplication: true,
      capacity: 8,
      durationMinutes: 120,
      onlineUrl: null,
    });
    expect(parseNotice(reading)).toMatchObject({ costWon: 0, requiresApplication: false, capacity: null, durationMinutes: 60 });
    expect(parseNotice(online)).toMatchObject({ onlineUrl: 'https://example.org/live/103', place: null });
  });

  it('여러 날 전시: 시작일 시각 ~ 종료일 시각, 소요 시간은 "소요 약 N분"', () => {
    const n = parseNotice('기획전\n일시: 2026-12-01 ~ 2026-12-20, 09:00~21:00\n비용: 무료\n관람 소요 약 30분.');
    expect(n).toMatchObject({ startsAt: '2026-12-01T09:00:00+09:00', endsAt: '2026-12-20T21:00:00+09:00', durationMinutes: 30 });
  });

  it('부담도 루브릭 · 단계 판정 · 종류', () => {
    const k = parseNotice(knitting);
    expect(burdenRubric(k)).toEqual({ talk: 1, crowd: 0, duration: 1, apply: 1 });
    expect(stageFor(ruleKind(k), burdenScore(burdenRubric(k)))).toBe(2);
    const r = parseNotice(reading);
    expect(ruleKind(r)).toBe('book');
    expect(stageFor('book', burdenScore(burdenRubric(r)))).toBe(1);
    expect(ruleKind(parseNotice(online))).toBe('online');
    expect(stageFor('online', 0)).toBe(0);
  });

  it('content_hash: 줄바꿈·공백 차이는 같은 원문', () => {
    expect(contentHash(reading)).toBe(contentHash(reading.replace(/\n/g, '\r\n').replace(/ /g, '  ')));
    expect(contentHash(reading)).not.toBe(contentHash(knitting));
  });
});

describe('가중치 (코드)', () => {
  it('α = min(활동 수 / 5, 1)', () => {
    expect([0, 1, 5, 9].map(habitAlpha)).toEqual([0, 0.2, 1, 1]);
  });
  it('I는 부담 낮은 쪽, 오늘의 방식 밖이면 감점', () => {
    const t = { mbti: 'INFP', todayMode: 1 };
    expect(traitScore({ stage: 1, burdenScore: 0 }, t)).toBeGreaterThan(traitScore({ stage: 1, burdenScore: 6 }, t));
    expect(traitScore({ stage: 2, burdenScore: 0 }, t)).toBeLessThan(traitScore({ stage: 1, burdenScore: 0 }, t));
  });
});
