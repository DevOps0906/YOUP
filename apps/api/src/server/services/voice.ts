import { VOICE_LIMITS, type VoiceMimeType } from '@youp/core/contracts/voice';
import { HttpError } from '../errors';

/**
 * 음성 소감(명세 13 V1 · ADR 0007) 서버 규칙.
 * 음성 원본은 메모리(Uint8Array)로만 다루고 디스크·로그·DB에 남기지 않는다.
 */

export const MASK = '[가림]';

const MASK_PATTERNS: readonly RegExp[] = [
  // 주민등록번호(외국인등록번호 포함): 6자리 + 7자리
  /\d{6}\s*[-–]?\s*[1-8]\d{6}/g,
  // 휴대전화: 010-1234-5678 · 010 1234 5678 · 01012345678
  /01[016789][-.\s]?\d{3,4}[-.\s]?\d{4}/g,
  // 일반 전화: 02-123-4567 · 031-1234-5678
  /0\d{1,2}[-.\s)]\s?\d{3,4}[-.\s]\d{4}/g,
  // 이메일
  /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g,
];

/** 받아쓴 글의 전화번호·이메일·주민번호를 '[가림]'으로 바꾼다(순수 함수). */
export function maskPersonalInfo(text: string): { text: string; masked: boolean } {
  let out = text;
  for (const re of MASK_PATTERNS) out = out.replace(re, MASK);
  return { text: out, masked: out !== text };
}

/** 공백을 정리하고 200자로 자른다. */
export function tidyTranscript(text: string): string {
  return text.replace(/\s+/g, ' ').trim().slice(0, VOICE_LIMITS.maxChars);
}

/** `audio/webm;codecs=opus` → `audio/webm`. 허용 목록 밖이면 null */
export function normalizeMime(type: string): VoiceMimeType | null {
  const base = type.split(';')[0]?.trim().toLowerCase() ?? '';
  const alias = base === 'audio/x-wav' || base === 'audio/wave' ? 'audio/wav' : base;
  return (VOICE_LIMITS.mimeTypes as readonly string[]).includes(alias) ? (alias as VoiceMimeType) : null;
}

function startsWith(bytes: Uint8Array, sig: readonly number[], offset = 0): boolean {
  return sig.every((b, i) => bytes[offset + i] === b);
}

const ascii = (s: string) => [...s].map((c) => c.charCodeAt(0));

/** 파일 앞부분이 선언한 형식과 맞는지 본다(확장자·mime만 믿지 않는다). */
export function matchesSignature(mime: VoiceMimeType, bytes: Uint8Array): boolean {
  switch (mime) {
    case 'audio/webm':
      return startsWith(bytes, [0x1a, 0x45, 0xdf, 0xa3]);
    case 'audio/ogg':
      return startsWith(bytes, ascii('OggS'));
    case 'audio/wav':
      return startsWith(bytes, ascii('RIFF')) && startsWith(bytes, ascii('WAVE'), 8);
    case 'audio/mp4':
      return startsWith(bytes, ascii('ftyp'), 4);
  }
}

/** WAV는 머리에서 길이(초)를 계산한다. 못 읽으면 null */
export function wavDurationSec(bytes: Uint8Array): number | null {
  if (bytes.length < 44) return null;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let offset = 12;
  let byteRate: number | null = null;
  while (offset + 8 <= bytes.length) {
    const id = String.fromCharCode(...bytes.subarray(offset, offset + 4));
    const size = view.getUint32(offset + 4, true);
    if (id === 'fmt ' && offset + 20 <= bytes.length) byteRate = view.getUint32(offset + 16, true);
    if (id === 'data') {
      if (!byteRate) return null;
      const dataSize = Math.min(size, bytes.length - offset - 8);
      return dataSize / byteRate;
    }
    offset += 8 + size + (size % 2);
  }
  return null;
}

export interface CheckedAudio {
  bytes: Uint8Array<ArrayBuffer>;
  mime: VoiceMimeType;
  durationSec: number;
}

/**
 * 크기·형식·길이를 확인한다.
 * - 2MB 초과 · 60초 초과 → AUDIO_TOO_LONG
 * - 허용 밖 mime · 빈 파일 · 머리 불일치 → AUDIO_INVALID
 */
export function checkAudio(input: { bytes: Uint8Array<ArrayBuffer>; type: string; declaredSec: number }): CheckedAudio {
  const { bytes, type, declaredSec } = input;
  if (bytes.byteLength > VOICE_LIMITS.maxBytes) throw new HttpError('AUDIO_TOO_LONG');
  const mime = normalizeMime(type);
  if (!mime || bytes.byteLength < 16 || !matchesSignature(mime, bytes)) throw new HttpError('AUDIO_INVALID');
  const measured = mime === 'audio/wav' ? wavDurationSec(bytes) : null;
  const durationSec = Math.max(declaredSec, measured ?? 0);
  // MediaRecorder 종료 지연을 감안해 1초 여유
  if (durationSec > VOICE_LIMITS.maxSeconds + 1) throw new HttpError('AUDIO_TOO_LONG');
  return { bytes, mime, durationSec: Math.round(Math.min(durationSec, VOICE_LIMITS.maxSeconds) * 10) / 10 };
}

/** 사용자별 토큰 버킷(메모리). 분당 5회, 넘으면 RATE_LIMITED. 서버 여러 대면 대마다 따로 센다. */
export function createRateLimiter(opts: { capacity: number; perMs: number; now?: () => number }) {
  const buckets = new Map<string, { tokens: number; at: number }>();
  const now = opts.now ?? Date.now;
  const refillPerMs = opts.capacity / opts.perMs;

  return {
    take(key: string): boolean {
      const t = now();
      if (buckets.size > 10_000) {
        for (const [k, b] of buckets) if (t - b.at > opts.perMs) buckets.delete(k);
      }
      const prev = buckets.get(key) ?? { tokens: opts.capacity, at: t };
      const tokens = Math.min(opts.capacity, prev.tokens + (t - prev.at) * refillPerMs);
      if (tokens < 1) {
        buckets.set(key, { tokens, at: t });
        return false;
      }
      buckets.set(key, { tokens: tokens - 1, at: t });
      return true;
    },
  };
}

export const voiceRateLimiter = createRateLimiter({ capacity: VOICE_LIMITS.perMinute, perMs: 60_000 });
