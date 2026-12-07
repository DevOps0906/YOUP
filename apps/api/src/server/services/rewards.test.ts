import { describe, expect, it } from 'vitest';
import { PIN_LOCK_MINUTES, PIN_MAX_FAILS, hashPin, isLocked, nextPinState, verifyPin } from '../pin';
import { draftSentences, looksLikeFormula, toCsv } from './reports';
import { suppressComplement, userTag } from './rewards';

const DEMO_HASH = 'scrypt$a1b2c3d4e5f60718293a4b5c6d7e8f90$314165da5e380fb99c64855421d1164eb872804855b4df25c03ce18828b48750';

describe('상점 PIN 해시', () => {
  it('시연 해시는 1234만 맞다', async () => {
    expect(await verifyPin('1234', DEMO_HASH)).toBe(true);
    expect(await verifyPin('1235', DEMO_HASH)).toBe(false);
  });

  it('새 해시는 솔트가 달라 매번 다르지만 검증된다', async () => {
    const a = await hashPin('0420');
    const b = await hashPin('0420');
    expect(a).not.toBe(b);
    expect(a).toMatch(/^scrypt\$[0-9a-f]{32}\$[0-9a-f]{64}$/);
    expect(await verifyPin('0420', a)).toBe(true);
  });

  it('형식이 틀린 해시는 예외 없이 false', async () => {
    expect(await verifyPin('1234', '')).toBe(false);
    expect(await verifyPin('1234', 'bcrypt$xx$yy')).toBe(false);
    expect(await verifyPin('1234', 'scrypt$zz$11')).toBe(false);
    expect(await verifyPin('1234', 'scrypt$a1b2$abcd')).toBe(false);
  });
});

describe('PIN 잠금', () => {
  const now = new Date('2026-12-07T05:00:00Z');

  it(`${PIN_MAX_FAILS}번째 실패에 ${PIN_LOCK_MINUTES}분 잠그고 횟수는 0으로`, () => {
    let s = { failedCount: 0, lockedUntil: null as Date | null };
    for (let i = 1; i < PIN_MAX_FAILS; i++) {
      s = nextPinState(s, false, now);
      expect(s).toEqual({ failedCount: i, lockedUntil: null });
    }
    s = nextPinState(s, false, now);
    expect(s.failedCount).toBe(0);
    expect(s.lockedUntil?.getTime()).toBe(now.getTime() + PIN_LOCK_MINUTES * 60_000);
    expect(isLocked(s, now)).toBe(true);
    expect(isLocked(s, new Date(now.getTime() + PIN_LOCK_MINUTES * 60_000 + 1))).toBe(false);
  });

  it('맞으면 실패 횟수 초기화', () => {
    expect(nextPinState({ failedCount: 3, lockedUntil: null }, true, now)).toEqual({ failedCount: 0, lockedUntil: null });
  });
});

describe('CSV', () => {
  it('BOM · CRLF · 따옴표 · 수식 주입 방지', () => {
    const csv = toCsv([
      ['a', 'b,c'],
      ['=1+1', 'say "hi"'],
      ['-3', '줄\n바꿈'],
    ]);
    expect(csv.startsWith('\uFEFF')).toBe(true);
    expect(csv).toBe('\uFEFFa,"b,c"\r\n\'=1+1,"say ""hi"""\r\n\'-3,"줄\n바꿈"\r\n');
  });
});

describe('CSV 수식 주입 (앞 공백·전각)', () => {
  it.each([' =1+1', '\t+SUM(A1)', '\u3000@cmd', '＝1+1', '＋1', '－1', '＠x', '  -2'])('%j → 앞에 \'', (v) => {
    expect(looksLikeFormula(v)).toBe(true);
    expect(toCsv([[v]])).toMatch(/^\uFEFF"?'/);
  });
  it('보통 글은 그대로', () => {
    expect(looksLikeFormula('points.hold')).toBe(false);
    expect(toCsv([['a b']])).toBe('\uFEFFa b\r\n');
  });
});

describe('보조 숨김', () => {
  it('숨긴 칸이 1개면 보이는 가장 작은 칸도 숨긴다', () => {
    expect(suppressComplement([12, null, 7, 30])).toEqual([12, null, null, 30]);
  });
  it('숨긴 칸이 0개·2개 이상이면 그대로', () => {
    expect(suppressComplement([12, 7])).toEqual([12, 7]);
    expect(suppressComplement([null, null, 7])).toEqual([null, null, 7]);
    expect(suppressComplement([null])).toEqual([null]);
  });
});

describe('청년 태그', () => {
  it('HMAC 키에 따라 달라지고 U-XXXX 4자리', () => {
    const id = '00000000-0000-0000-0000-000000000101';
    expect(userTag(id, 'k1')).toMatch(/^U-[0-9A-F]{4}$/);
    expect(userTag(id, 'k1')).toBe(userTag(id.toUpperCase(), 'k1'));
    expect(userTag(id, 'k1')).not.toBe(userTag(id, 'k2'));
  });
});

describe('리포트 초안 문장', () => {
  it('숫자가 있으면 사실 문장, 숨겨졌으면 숨겼다고만', () => {
    const lines = draftSentences({
      month: '2026-12',
      first: { signups: 20, within30d: 6, ratePct: 30 },
      next: { participants: null, moved: null, ratePct: null },
      stages: [
        { stage: 0, participants: null },
        { stage: 1, participants: 7 },
        { stage: 2, participants: 5 },
      ],
      points: { earned: 12000, redeemed: null, earners: 8 },
    });
    expect(lines[0]).toBe('2026년 12월 가입자 20명 중 6명(30%)이 30일 안에 첫 참여를 했어요. 목표 25%보다 5%p 높아요.');
    expect(lines[1]).toContain('숨겼어요');
    expect(lines).toContain('가장 많은 사람이 참여한 단계는 1단계(7명)예요.');
    expect(lines).toContain('2026년 12월에 8명이 12,000P를 적립했어요.');
    expect(lines.join(' ')).not.toMatch(/고립|진단/);
  });
});
