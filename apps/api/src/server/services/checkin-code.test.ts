import type { QueryResult } from 'pg';
import { afterEach, describe, expect, it } from 'vitest';
import type { Db } from '../db';
import { HttpError } from '../errors';
import { hashKioskKey, matchSiteCode, qrToken, siteCode } from '../qr';
import {
  CODE_MAX_FAILURES,
  CODE_WINDOW_MS,
  attendanceResult,
  checkinByCode,
  releaseCodeAttempt,
  reserveCodeAttempt,
  resetCodeFailures,
} from './checkin';
import { authorizeKiosk } from './kiosk';

const secret = Buffer.from('0123456789abcdef0123', 'utf8');
const other = Buffer.from('fedcba9876543210fedc', 'utf8');
const site = '7f1c2a9e-3b4d-4e5f-8a6b-1c2d3e4f5a6b';
const step = 29_000_000;

describe('현장 6자리 코드', () => {
  it('같은 입력이면 같은 6자리 숫자, 입력이 바뀌면 달라진다', () => {
    const c = siteCode(secret, site, step);
    expect(c).toMatch(/^\d{6}$/);
    expect(siteCode(secret, site.toUpperCase(), step)).toBe(c);
    expect(siteCode(other, site, step)).not.toBe(c);
    expect(siteCode(secret, site, step + 1)).not.toBe(c);
    expect(c).not.toBe(qrToken(secret, site, step));
  });

  it('앞자리 0을 유지해 항상 6자리', () => {
    const codes = Array.from({ length: 2000 }, (_, i) => siteCode(secret, site, step + i));
    expect(codes.every((x) => /^\d{6}$/.test(x))).toBe(true);
    expect(codes.some((x) => x.startsWith('0'))).toBe(true);
  });

  it('현재 ±1단계만 맞고 그 단계를 돌려준다', () => {
    expect(matchSiteCode(secret, site, siteCode(secret, site, step), step)).toBe(step);
    expect(matchSiteCode(secret, site, siteCode(secret, site, step - 1), step)).toBe(step - 1);
    expect(matchSiteCode(secret, site, siteCode(secret, site, step + 1), step)).toBe(step + 1);
    expect(matchSiteCode(secret, site, siteCode(secret, site, step - 2), step)).toBeNull();
    expect(matchSiteCode(secret, site, siteCode(secret, site, step + 2), step)).toBeNull();
    expect(matchSiteCode(other, site, siteCode(secret, site, step), step)).toBeNull();
    expect(matchSiteCode(secret, site, '12345', step)).toBeNull();
    expect(matchSiteCode(secret, site, '1234567', step)).toBeNull();
  });
});

type Call = { text: string; values?: unknown[] };
function fakeDb(handler: (text: string, values?: unknown[]) => unknown[]): Db & { calls: Call[] } {
  const calls: Call[] = [];
  return {
    calls,
    async query(text: string, values?: unknown[]) {
      calls.push({ text, values });
      const rows = handler(text, values);
      return { rows, rowCount: rows.length } as unknown as QueryResult;
    },
  } as Db & { calls: Call[] };
}

describe('키오스크 기기 인증', () => {
  const key = 'tablet-key-1';

  it('키 원문이 아닌 sha256 hex로 찾고, 허용되면 last_seen_at을 갱신한다', async () => {
    const db = fakeDb((text) => (text.includes('from kiosk_devices') ? [{ id: 'dev-1', allowed: true }] : []));
    await expect(authorizeKiosk(db, key, site, [])).resolves.toBe('device');
    expect(db.calls[0]?.values).toEqual([hashKioskKey(key), site]);
    expect(hashKioskKey(key)).toMatch(/^[0-9a-f]{64}$/);
    expect(db.calls.some((c) => c.values?.includes(key))).toBe(false);
    expect(db.calls[1]?.text).toContain('last_seen_at');
    expect(db.calls[1]?.values).toEqual(['dev-1']);
  });

  it('등록됐지만 꺼졌거나 다른 스팟 기기면 대체 키가 있어도 거절', async () => {
    const db = fakeDb((text) => (text.includes('from kiosk_devices') ? [{ id: 'dev-1', allowed: false }] : []));
    await expect(authorizeKiosk(db, key, site, [key])).resolves.toBeNull();
    expect(db.calls).toHaveLength(1);
  });

  it('테이블에 없으면 KIOSK_DEVICE_KEYS로만 임시 허용', async () => {
    const db = fakeDb(() => []);
    await expect(authorizeKiosk(db, 'demo-kiosk', site, ['demo-kiosk'])).resolves.toBe('fallback');
    await expect(authorizeKiosk(db, 'nope', site, ['demo-kiosk'])).resolves.toBeNull();
    await expect(authorizeKiosk(db, null, site, ['demo-kiosk'])).resolves.toBeNull();
  });
});

describe('코드 인증 (가짜 DB)', () => {
  const user = 'u-1';
  const nowMs = step * 60_000 + 5_000;
  afterEach(() => resetCodeFailures());

  function dbFor(calls: string[], delayMs = 0) {
    const db = fakeDb((text) => {
      calls.push(text);
      if (text.includes('select secret from qr_sites')) return [{ secret }];
      if (text.includes('do_checkin_code')) return [{ checkin_id: 'c-1', status: 'ok' }];
      if (text.includes('from checkins c join events e')) return [{ points: 1500, event_id: 'e-1', event_title: '전시' }];
      return [];
    });
    if (!delayMs) return db;
    // 실제 DB처럼 응답을 늦춰 동시 요청이 겹치게 한다
    const query = db.query.bind(db);
    db.query = (async (text: string, values?: unknown[]) => {
      await new Promise((r) => setTimeout(r, delayMs));
      return query(text, values);
    }) as typeof db.query;
    return db;
  }

  it('맞는 코드면 그 단계로 do_checkin_code를 부르고 원장 값을 돌려준다', async () => {
    const calls: string[] = [];
    const db = dbFor(calls);
    const res = await checkinByCode(db, user, { site, code: siteCode(secret, site, step - 1), deviceId: 'device-123' }, nowMs);
    expect(res).toEqual({ checkinId: 'c-1', status: 'ok', points: 1500, eventId: 'e-1', eventTitle: '전시' });
    const call = db.calls.find((c) => c.text.includes('do_checkin_code'));
    expect(call?.values).toEqual([user, site, step - 1, 'device-123']);
  });

  it('틀린 코드는 CODE_INVALID, 일정 횟수 넘게 틀리면 RATE_LIMITED', async () => {
    const db = dbFor([]);
    const wrong = String((Number(siteCode(secret, site, step)) + 1) % 1_000_000).padStart(6, '0');
    for (let i = 0; i < CODE_MAX_FAILURES; i++) {
      await expect(checkinByCode(db, user, { site, code: wrong, deviceId: 'device-123' }, nowMs)).rejects.toMatchObject({
        code: 'CODE_INVALID',
      });
    }
    await expect(checkinByCode(db, user, { site, code: siteCode(secret, site, step), deviceId: 'device-123' }, nowMs)).rejects.toBeInstanceOf(
      HttpError,
    );
    expect(reserveCodeAttempt(user, nowMs)).toBe(false);
    expect(db.calls.some((c) => c.text.includes('do_checkin_code'))).toBe(false);
  });

  it('동시 요청 20건: 한도(5) 초과분은 DB를 거치기 전에 RATE_LIMITED', async () => {
    const db = dbFor([], 5);
    const wrong = String((Number(siteCode(secret, site, step)) + 1) % 1_000_000).padStart(6, '0');
    const results = await Promise.all(
      Array.from({ length: 20 }, () =>
        checkinByCode(db, user, { site, code: wrong, deviceId: 'device-123' }, nowMs).then(
          () => 'ok',
          (e: unknown) => (e as HttpError).code,
        ),
      ),
    );
    expect(results.filter((r) => r === 'CODE_INVALID')).toHaveLength(CODE_MAX_FAILURES);
    expect(results.filter((r) => r === 'RATE_LIMITED')).toHaveLength(20 - CODE_MAX_FAILURES);
    expect(db.calls.filter((c) => c.text.includes('select secret from qr_sites'))).toHaveLength(CODE_MAX_FAILURES);
  });

  it('맞는 코드는 예약을 되돌려 횟수에 들어가지 않는다', async () => {
    const db = dbFor([]);
    for (let i = 0; i < CODE_MAX_FAILURES + 2; i++) {
      await checkinByCode(db, user, { site, code: siteCode(secret, site, step), deviceId: 'device-123' }, nowMs);
    }
    expect(reserveCodeAttempt(user, nowMs)).toBe(true);
  });

  it('제한 창이 지나면 다시 센다', () => {
    for (let i = 0; i < CODE_MAX_FAILURES; i++) expect(reserveCodeAttempt(user, 0)).toBe(true);
    expect(reserveCodeAttempt(user, 0)).toBe(false);
    expect(reserveCodeAttempt(user, CODE_WINDOW_MS + 1)).toBe(true);
    releaseCodeAttempt(user);
  });
});

describe('출석 응답 분기', () => {
  it('정상 인증: 원장 값 그대로', () => {
    expect(attendanceResult(2, { checkin_id: 'c', status: 'ok', hold_amount: null, points: 50 }, [])).toEqual({
      attendedLast7: 2,
      points: 50,
      pendingPoints: 0,
      capReached: false,
    });
  });

  it('정상 인증인데 원장 행이 없으면 하루 상한', () => {
    expect(attendanceResult(1, { checkin_id: 'c', status: 'ok', hold_amount: null, points: 0 }, [])).toMatchObject({
      points: 0,
      capReached: true,
    });
  });

  it('보류 인증: points 0, 보류 건이 늘어난 만큼 pendingPoints', () => {
    expect(
      attendanceResult(1, { checkin_id: 'c', status: 'held', hold_amount: 1050, points: 0 }, [{ checkin_id: 'c', amount: 1000 }]),
    ).toEqual({ attendedLast7: 1, points: 0, pendingPoints: 50, capReached: false });
  });
});
