import { describe, expect, it } from 'vitest';
import { HttpError } from '../errors';
import {
  MASK,
  MAX_FORM_BYTES,
  checkAudio,
  createRateLimiter,
  finalizeTranscript,
  maskPersonalInfo,
  normalizeMime,
  readVoiceForm,
  wavDurationSec,
} from './voice';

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
    ['사무실 0212345678로', `사무실 ${MASK}로`],
    ['021234567', MASK],
    ['0311234567 번', `${MASK} 번`],
    ['국민 123456-78-901234 계좌', `국민 ${MASK} 계좌`],
    ['카드 1234 5678 9012 3456', `카드 ${MASK}`],
    ['계좌1101234567890요', `계좌${MASK}요`],
  ])('%s → 가림', (input, expected) => {
    expect(maskPersonalInfo(input)).toEqual({ text: expected, masked: true });
  });

  it('개인정보가 없으면 그대로', () => {
    const text = '3시에 2,000원 내고 15분 걸어서 갔어요';
    expect(maskPersonalInfo(text)).toEqual({ text, masked: false });
  });
});

describe('finalizeTranscript', () => {
  it('공백을 정리하고 200자로 자른다', () => {
    expect(finalizeTranscript('  좋았어요 \n\n 정말 ')).toEqual({ text: '좋았어요 정말', masked: false });
    expect(finalizeTranscript('가'.repeat(300)).text).toHaveLength(200);
  });

  it('가린 뒤에 자른다: 200자 경계에 걸친 번호도 남지 않는다', () => {
    const out = finalizeTranscript(`${'가'.repeat(190)} 010-1234-5678 끝`);
    expect(out.masked).toBe(true);
    expect(out.text).not.toMatch(/\d/);
    expect(out.text.length).toBeLessThanOrEqual(200);
  });

  it("경계에서 '[가림]'이 반쯤 잘리면 떼어 낸다", () => {
    const out = finalizeTranscript(`${'가'.repeat(197)} 010-1234-5678`);
    expect(out.text).toBe('가'.repeat(197));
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

  it('압축 파일은 바이트로 본 길이 하한으로도 판정(앱이 보낸 길이를 속여도 막힘)', () => {
    const webm = (bytes: number) => {
      const b = new Uint8Array(bytes);
      b.set([0x1a, 0x45, 0xdf, 0xa3]);
      return b;
    };
    // 32kbps 60초 ≈ 240KB: 정상 통과
    expect(checkAudio({ bytes: webm(240_000), type: 'audio/webm', declaredSec: 60 }).durationSec).toBe(60);
    // 1.3MB를 10초라고 속임 → 160kbps로 봐도 65초 → 거절
    expect(codeOf(() => checkAudio({ bytes: webm(1_300_000), type: 'audio/webm', declaredSec: 10 }))).toBe('AUDIO_TOO_LONG');
    const ogg = webm(1_300_000);
    ogg.set([0x4f, 0x67, 0x67, 0x53]);
    expect(codeOf(() => checkAudio({ bytes: ogg, type: 'audio/ogg', declaredSec: 1 }))).toBe('AUDIO_TOO_LONG');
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

describe('readVoiceForm', () => {
  const streamOf = (total: number, chunk = 64 * 1024) => {
    let sent = 0;
    let pulls = 0;
    const body = new ReadableStream<Uint8Array>({
      pull(ctrl) {
        pulls++;
        if (sent >= total) return ctrl.close();
        const n = Math.min(chunk, total - sent);
        sent += n;
        ctrl.enqueue(new Uint8Array(n));
      },
    });
    return { body, pulled: () => pulls };
  };
  const chunked = (body: ReadableStream<Uint8Array>) =>
    new Request('http://localhost/x', {
      method: 'POST',
      headers: { 'content-type': 'multipart/form-data; boundary=x' },
      body,
      duplex: 'half',
    } as RequestInit & { duplex: 'half' });

  it('content-length가 상한을 넘으면 본문을 읽지 않고 AUDIO_TOO_LONG', async () => {
    const s = streamOf(10);
    const req = new Request('http://localhost/x', {
      method: 'POST',
      headers: { 'content-length': String(MAX_FORM_BYTES + 1) },
      body: s.body,
      duplex: 'half',
    } as RequestInit & { duplex: 'half' });
    await expect(readVoiceForm(req)).rejects.toMatchObject({ code: 'AUDIO_TOO_LONG' });
    expect(s.pulled()).toBeLessThanOrEqual(1);
  });

  it('content-length 없이(chunked) 상한을 넘으면 그 자리에서 멈춘다', async () => {
    const s = streamOf(MAX_FORM_BYTES * 4);
    await expect(readVoiceForm(chunked(s.body))).rejects.toMatchObject({ code: 'AUDIO_TOO_LONG' });
    // 상한 + 한 조각까지만 읽음 (8MB 전부 읽지 않음)
    expect(s.pulled()).toBeLessThanOrEqual(Math.ceil(MAX_FORM_BYTES / (64 * 1024)) + 3);
  });

  it('상한 안의 multipart는 그대로 풀린다', async () => {
    const form = new FormData();
    form.set('consent', '1');
    form.set('audio', new Blob([makeWav(1)], { type: 'audio/wav' }), 'v.wav');
    const src = new Request('http://localhost/x', { method: 'POST', body: form });
    const req = new Request('http://localhost/x', {
      method: 'POST',
      headers: { 'content-type': src.headers.get('content-type')! },
      body: src.body,
      duplex: 'half',
    } as RequestInit & { duplex: 'half' });
    expect(req.headers.get('content-length')).toBeNull();
    const out = await readVoiceForm(req);
    expect(out.get('consent')).toBe('1');
    expect(out.get('audio')).toBeInstanceOf(Blob);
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
