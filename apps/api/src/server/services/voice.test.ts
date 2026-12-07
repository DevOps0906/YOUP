import { describe, expect, it } from 'vitest';
import { HttpError } from '../errors';
import { MASK, checkAudio, createRateLimiter, maskPersonalInfo, normalizeMime, tidyTranscript, wavDurationSec } from './voice';

/** 16kHz · 16bit · mono 무음 WAV */
function makeWav(seconds: number): Uint8Array<ArrayBuffer> {
  const sampleRate = 16_000;
  const dataSize = Math.round(seconds * sampleRate) * 2;
  const buf = new Uint8Array(44 + dataSize);
  const v = new DataView(buf.buffer);
  const w = (o: number, s: string) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  w(0, 'RIFF');
  v.setUint32(4, 36 + dataSize, true);
  w(8, 'WAVE');
  w(12, 'fmt ');
  v.setUint32(16, 16, true);
  v.setUint16(20, 1, true);
  v.setUint16(22, 1, true);
  v.setUint32(24, sampleRate, true);
  v.setUint32(28, sampleRate * 2, true);
  v.setUint16(32, 2, true);
  v.setUint16(34, 16, true);
  w(36, 'data');
  v.setUint32(40, dataSize, true);
  return buf;
}

const codeOf = (fn: () => unknown) => {
  try {
    fn();
  } catch (e) {
    return e instanceof HttpError ? e.code : 'other';
  }
  return null;
};

describe('maskPersonalInfo', () => {
  it.each([
    ['제 번호는 010-1234-5678이에요', `제 번호는 ${MASK}이에요`],
    ['01012345678로 연락 주세요', `${MASK}로 연락 주세요`],
    ['010 1234 5678', MASK],
    ['사무실 02-123-4567', `사무실 ${MASK}`],
    ['메일은 youth.test+1@example.co.kr 입니다', `메일은 ${MASK} 입니다`],
    ['주민번호 990101-1234567', `주민번호 ${MASK}`],
    ['9901011234567', MASK],
  ])('%s → 가림', (input, expected) => {
    expect(maskPersonalInfo(input)).toEqual({ text: expected, masked: true });
  });

  it('개인정보가 없으면 그대로', () => {
    const text = '3시에 2,000원 내고 15분 걸어서 갔어요';
    expect(maskPersonalInfo(text)).toEqual({ text, masked: false });
  });
});

describe('tidyTranscript', () => {
  it('공백을 정리하고 200자로 자른다', () => {
    expect(tidyTranscript('  좋았어요 \n\n 정말 ')).toBe('좋았어요 정말');
    expect(tidyTranscript('가'.repeat(300))).toHaveLength(200);
  });
});

describe('checkAudio', () => {
  it('mime 매개변수를 떼고 허용 목록만 받는다', () => {
    expect(normalizeMime('audio/webm;codecs=opus')).toBe('audio/webm');
    expect(normalizeMime('audio/x-wav')).toBe('audio/wav');
    expect(normalizeMime('audio/mpeg')).toBeNull();
    expect(normalizeMime('video/webm')).toBeNull();
  });

  it('WAV 머리에서 길이를 잰다', () => {
    expect(wavDurationSec(makeWav(2))).toBeCloseTo(2, 3);
  });

  it('정상 WAV는 통과, 길이는 큰 쪽', () => {
    const out = checkAudio({ bytes: makeWav(3), type: 'audio/wav', declaredSec: 1 });
    expect(out).toMatchObject({ mime: 'audio/wav', durationSec: 3 });
  });

  it('webm 머리 확인', () => {
    const webm = new Uint8Array(32);
    webm.set([0x1a, 0x45, 0xdf, 0xa3]);
    expect(checkAudio({ bytes: webm, type: 'audio/webm;codecs=opus', declaredSec: 4 }).durationSec).toBe(4);
  });

  it('형식 오류 → AUDIO_INVALID', () => {
    expect(codeOf(() => checkAudio({ bytes: makeWav(1), type: 'audio/webm', declaredSec: 1 }))).toBe('AUDIO_INVALID');
    expect(codeOf(() => checkAudio({ bytes: makeWav(1), type: 'audio/mpeg', declaredSec: 1 }))).toBe('AUDIO_INVALID');
    expect(codeOf(() => checkAudio({ bytes: new Uint8Array(4), type: 'audio/wav', declaredSec: 1 }))).toBe('AUDIO_INVALID');
  });

  it('60초·2MB 초과 → AUDIO_TOO_LONG', () => {
    expect(codeOf(() => checkAudio({ bytes: makeWav(1), type: 'audio/wav', declaredSec: 90 }))).toBe('AUDIO_TOO_LONG');
    expect(codeOf(() => checkAudio({ bytes: makeWav(62), type: 'audio/wav', declaredSec: 10 }))).toBe('AUDIO_TOO_LONG');
    expect(codeOf(() => checkAudio({ bytes: new Uint8Array(2 * 1024 * 1024 + 1), type: 'audio/wav', declaredSec: 1 }))).toBe(
      'AUDIO_TOO_LONG',
    );
  });
});

describe('createRateLimiter', () => {
  it('분당 5회, 시간이 지나면 다시 채워진다', () => {
    let t = 0;
    const rl = createRateLimiter({ capacity: 5, perMs: 60_000, now: () => t });
    for (let i = 0; i < 5; i++) expect(rl.take('u1')).toBe(true);
    expect(rl.take('u1')).toBe(false);
    expect(rl.take('u2')).toBe(true);
    t += 12_000;
    expect(rl.take('u1')).toBe(true);
    expect(rl.take('u1')).toBe(false);
  });
});
