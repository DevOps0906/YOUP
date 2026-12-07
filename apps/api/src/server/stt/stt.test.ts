import { describe, expect, it, vi } from 'vitest';
import { HttpError } from '../errors';
import { selectStt } from './index';
import { MOCK_SENTENCES, mockSentence } from './mock';
import { createOpenAiStt } from './openai';

describe('selectStt', () => {
  it('키가 없거나 STT_PROVIDER=mock이면 mock', () => {
    expect(selectStt({}).name).toBe('mock');
    expect(selectStt({ STT_PROVIDER: 'mock', OPENAI_API_KEY: 'k' }).name).toBe('mock');
  });

  it('키가 있으면 openai', () => {
    expect(selectStt({ OPENAI_API_KEY: 'k' }).name).toBe('openai');
  });

  it('운영에서 mock 금지 → UNAVAILABLE', () => {
    expect(() => selectStt({ NODE_ENV: 'production' })).toThrow(HttpError);
    expect(() => selectStt({ NODE_ENV: 'production', STT_PROVIDER: 'mock', OPENAI_API_KEY: 'k' })).toThrow(HttpError);
    expect(selectStt({ NODE_ENV: 'production', OPENAI_API_KEY: 'k' }).name).toBe('openai');
  });
});

describe('mock STT', () => {
  it('길이에 따라 정해진 예문 하나', () => {
    expect(mockSentence(2)).toBe(MOCK_SENTENCES[0]);
    expect(mockSentence(8)).toBe(MOCK_SENTENCES[1]);
    expect(mockSentence(40)).toBe(MOCK_SENTENCES[2]);
  });
});

describe('openai STT', () => {
  const input = { bytes: new Uint8Array([1, 2, 3]), mime: 'audio/webm' as const, durationSec: 3 };

  it('ko로 보내고 text를 돌려준다', async () => {
    const fetchImpl = vi.fn(async (_url: unknown, init?: RequestInit) => {
      const form = init?.body as FormData;
      expect(form.get('language')).toBe('ko');
      expect(form.get('model')).toBe('whisper-1');
      expect(form.get('file')).toBeInstanceOf(Blob);
      return Response.json({ text: '좋았어요' });
    });
    const stt = createOpenAiStt({ apiKey: 'k', model: 'whisper-1', fetchImpl: fetchImpl as unknown as typeof fetch });
    await expect(stt.transcribe(input)).resolves.toBe('좋았어요');
  });

  it('공급자 오류 → UNAVAILABLE (응답 내용은 로그에 남기지 않음)', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const stt = createOpenAiStt({
      apiKey: 'secret-key',
      model: 'whisper-1',
      fetchImpl: (async () => new Response('boom', { status: 500 })) as unknown as typeof fetch,
    });
    await expect(stt.transcribe(input)).rejects.toMatchObject({ code: 'UNAVAILABLE' });
    expect(JSON.stringify(error.mock.calls)).not.toContain('secret-key');
    error.mockRestore();
  });
});
