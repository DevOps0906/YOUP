import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

let userSeq = 0;
let currentUser = '';

vi.mock('../../../../server/auth', () => ({
  requireYouth: vi.fn(async () => ({ userId: currentUser })),
}));
vi.mock('../../../../server/db', () => ({ getPool: () => ({ query: vi.fn() }) }));

const { POST } = await import('./route');

function wav(seconds: number): Uint8Array<ArrayBuffer> {
  const sampleRate = 8_000;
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

function request(fields: { audio?: Blob; durationSec?: string; consent?: string }) {
  const form = new FormData();
  if (fields.audio) form.set('audio', fields.audio, 'voice.wav');
  if (fields.durationSec !== undefined) form.set('durationSec', fields.durationSec);
  if (fields.consent !== undefined) form.set('consent', fields.consent);
  return new Request('http://localhost/api/voice/transcribe', { method: 'POST', body: form });
}

const wavBlob = (sec: number) => new Blob([wav(sec)], { type: 'audio/wav' });

async function call(fields: Parameters<typeof request>[0]) {
  const res = await POST(request(fields), undefined);
  return { status: res.status, body: (await res.json()) as Record<string, unknown> & { error?: { code: string } } };
}

describe('POST /api/voice/transcribe', () => {
  const logs: unknown[][] = [];
  beforeEach(() => {
    currentUser = `00000000-0000-4000-8000-${String(++userSeq).padStart(12, '0')}`;
    vi.stubEnv('STT_PROVIDER', 'mock');
    vi.stubEnv('NODE_ENV', 'test');
    logs.length = 0;
    for (const m of ['log', 'info', 'warn', 'error'] as const) {
      vi.spyOn(console, m).mockImplementation((...args: unknown[]) => void logs.push(args));
    }
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it('작은 wav → mock 받아쓰기, 로그에는 크기·길이·ms만', async () => {
    const { status, body } = await call({ audio: wavBlob(2), durationSec: '2', consent: '1' });
    expect(status).toBe(200);
    expect(body).toMatchObject({ provider: 'mock', masked: false, durationSec: 2 });
    expect(typeof body.text).toBe('string');
    const logged = JSON.stringify(logs);
    expect(logged).toContain('voice transcribed');
    expect(logged).not.toContain(String(body.text));
    expect(logged).not.toContain('RIFF');
  });

  it('동의 필드 없음 → CONSENT_REQUIRED', async () => {
    const { status, body } = await call({ audio: wavBlob(1), durationSec: '1' });
    expect(status).toBe(403);
    expect(body.error?.code).toBe('CONSENT_REQUIRED');
  });

  it('형식 오류 → AUDIO_INVALID', async () => {
    const fake = new Blob([new Uint8Array(64)], { type: 'audio/wav' });
    expect((await call({ audio: fake, durationSec: '1', consent: '1' })).body.error?.code).toBe('AUDIO_INVALID');
    const mp3 = new Blob([wav(1)], { type: 'audio/mpeg' });
    expect((await call({ audio: mp3, durationSec: '1', consent: '1' })).body.error?.code).toBe('AUDIO_INVALID');
  });

  it('60초 초과 → AUDIO_TOO_LONG', async () => {
    const { status, body } = await call({ audio: wavBlob(1), durationSec: '75', consent: '1' });
    expect(status).toBe(413);
    expect(body.error?.code).toBe('AUDIO_TOO_LONG');
  });

  it('content-length 없이 2MB+여유를 넘는 본문 → AUDIO_TOO_LONG(413)', async () => {
    let left = 3 * 1024 * 1024;
    const body = new ReadableStream<Uint8Array>({
      pull(ctrl) {
        if (left <= 0) return ctrl.close();
        left -= 64 * 1024;
        ctrl.enqueue(new Uint8Array(64 * 1024));
      },
    });
    const req = new Request('http://localhost/api/voice/transcribe', {
      method: 'POST',
      headers: { 'content-type': 'multipart/form-data; boundary=x' },
      body,
      duplex: 'half',
    } as RequestInit & { duplex: 'half' });
    const res = await POST(req, undefined);
    expect(res.status).toBe(413);
    expect(((await res.json()) as { error: { code: string } }).error.code).toBe('AUDIO_TOO_LONG');
    expect(left).toBeGreaterThan(0);
  });

  it('분당 5회 넘으면 RATE_LIMITED', async () => {
    for (let i = 0; i < 5; i++) expect((await call({ audio: wavBlob(1), durationSec: '1', consent: '1' })).status).toBe(200);
    const { status, body } = await call({ audio: wavBlob(1), durationSec: '1', consent: '1' });
    expect(status).toBe(429);
    expect(body.error?.code).toBe('RATE_LIMITED');
  });

  it('운영에서 키가 없으면 UNAVAILABLE (mock 금지)', async () => {
    vi.stubEnv('NODE_ENV', 'production');
    vi.stubEnv('STT_PROVIDER', '');
    vi.stubEnv('OPENAI_API_KEY', '');
    const { status, body } = await call({ audio: wavBlob(1), durationSec: '1', consent: '1' });
    expect(status).toBe(503);
    expect(body.error?.code).toBe('UNAVAILABLE');
  });
});
