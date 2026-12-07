import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '@youp/core/contracts';
import { mapPgError } from './errors';
import { toErrorResponse } from './http';

const pg = (code: string, message = '') => Object.assign(new Error(message), { code });

describe('pg 오류 → ErrorCode', () => {
  it('DB 함수의 SQLSTATE', () => {
    expect(mapPgError(pg('P0001', 'daily cap reached'))).toBe('DAILY_CAP_REACHED');
    expect(mapPgError(pg('P0002', 'insufficient points'))).toBe('INSUFFICIENT_POINTS');
    expect(mapPgError(pg('P0003', 'qr token expired'))).toBe('QR_EXPIRED');
    expect(mapPgError(pg('P0004', 'out of range: 120 m'))).toBe('OUT_OF_RANGE');
    expect(mapPgError(pg('P0005', 'no checkin today'))).toBe('NO_CHECKIN_TODAY');
  });

  it('기본 raise(P0001)는 메시지로 구분', () => {
    expect(mapPgError(pg('P0001', 'event not open'))).toBe('EVENT_NOT_OPEN');
    expect(mapPgError(pg('P0001', 'unknown qr site'))).toBe('QR_INVALID');
    expect(mapPgError(pg('P0001', 'hold not found'))).toBe('NOT_FOUND');
    expect(mapPgError(pg('P0001', 'proposal not pending'))).toBe('NOT_FOUND');
    expect(mapPgError(pg('P0001', 'checkin not found'))).toBe('NOT_FOUND');
    expect(mapPgError(pg('P0001', 'not an operator of this org'))).toBe('FORBIDDEN');
    expect(mapPgError(pg('P0001', 'L3 needs an admin'))).toBe('FORBIDDEN');
    expect(mapPgError(pg('P0001', 'something else'))).toBeNull();
  });

  it('unique 위반은 경로가 정한다', () => {
    expect(mapPgError(pg('23505'), { uniqueViolation: 'ALREADY_CHECKED_IN' })).toBe('ALREADY_CHECKED_IN');
    expect(mapPgError(pg('23505'), { uniqueViolation: 'ALREADY_ATTENDED' })).toBe('ALREADY_ATTENDED');
    expect(mapPgError(pg('23505'))).toBeNull();
  });

  it('모르는 오류는 null', () => {
    expect(mapPgError(new Error('boom'))).toBeNull();
    expect(mapPgError(pg('42P01', 'relation does not exist'))).toBeNull();
    expect(mapPgError(null)).toBeNull();
  });
});

describe('오류 응답', () => {
  afterEach(() => vi.restoreAllMocks());

  it('ApiError 형식 · 상태 코드', async () => {
    const res = toErrorResponse(pg('P0004', 'out of range: 120 m'), 'test');
    expect(res.status).toBe(400);
    const body = ApiError.parse(await res.json());
    expect(body.error.code).toBe('OUT_OF_RANGE');
    expect(body.error.message).not.toContain('120');
  });

  it('INTERNAL 응답에는 SQL·상세가 없다', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const res = toErrorResponse(pg('42601', 'syntax error at or near "select secret from qr_sites"'), 'test');
    expect(res.status).toBe(500);
    const text = await res.text();
    expect(text).not.toContain('qr_sites');
    expect(ApiError.parse(JSON.parse(text)).error.code).toBe('INTERNAL');
  });
});
