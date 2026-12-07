import { randomBytes, scrypt, timingSafeEqual, type ScryptOptions } from 'node:crypto';

/**
 * 상점 PIN (명세 10). 원문은 저장·로그하지 않고 `scrypt$<솔트 hex>$<해시 hex>`만 partners.pin_hash에 둔다.
 * 5번 연속 틀리면 PIN_LOCK_MINUTES분 동안 그 상점의 사용 처리를 막는다(명세 10 ‘예외’).
 */
export const PIN_MAX_FAILS = 5;
export const PIN_LOCK_MINUTES = 10;

const KEY_LEN = 32;
const PARAMS: ScryptOptions = { N: 16384, r: 8, p: 1 };

function derive(pin: string, salt: Buffer): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scrypt(pin, salt, KEY_LEN, PARAMS, (err, key) => (err ? reject(err) : resolve(key)));
  });
}

export async function hashPin(pin: string, salt: Buffer = randomBytes(16)): Promise<string> {
  return `scrypt$${salt.toString('hex')}$${(await derive(pin, salt)).toString('hex')}`;
}

/** 형식이 틀린 해시는 false (예외를 던지지 않는다) */
export async function verifyPin(pin: string, stored: string): Promise<boolean> {
  const [scheme, saltHex, hashHex] = stored.split('$');
  if (scheme !== 'scrypt' || !saltHex || !hashHex || !/^[0-9a-f]+$/i.test(saltHex) || !/^[0-9a-f]+$/i.test(hashHex)) return false;
  const expected = Buffer.from(hashHex, 'hex');
  if (expected.length !== KEY_LEN) return false;
  const actual = await derive(pin, Buffer.from(saltHex, 'hex'));
  return timingSafeEqual(actual, expected);
}

export interface PinState {
  failedCount: number;
  lockedUntil: Date | null;
}

export function isLocked(state: PinState, now: Date): boolean {
  return state.lockedUntil !== null && state.lockedUntil.getTime() > now.getTime();
}

/**
 * 잠기지 않은 상태에서 한 번 시도한 뒤의 상태(잠겨 있으면 시도 자체를 받지 않는다).
 * 맞으면 초기화, 5번째 틀리면 잠그고 횟수는 0부터 다시 센다.
 */
export function nextPinState(state: PinState, ok: boolean, now: Date): PinState {
  if (ok) return { failedCount: 0, lockedUntil: null };
  const failed = state.failedCount + 1;
  if (failed >= PIN_MAX_FAILS) return { failedCount: 0, lockedUntil: new Date(now.getTime() + PIN_LOCK_MINUTES * 60_000) };
  return { failedCount: failed, lockedUntil: null };
}
