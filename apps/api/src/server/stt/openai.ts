import { HttpError } from '../errors';
import type { SttProvider } from './types';

const ENDPOINT = 'https://api.openai.com/v1/audio/transcriptions';
const TIMEOUT_MS = 20_000;

const EXT: Record<string, string> = {
  'audio/webm': 'webm',
  'audio/ogg': 'ogg',
  'audio/mp4': 'm4a',
  'audio/wav': 'wav',
};

/** OpenAI 받아쓰기. 키·음성·응답 글은 로그에 남기지 않는다(상태 코드만). */
export function createOpenAiStt(opts: { apiKey: string; model: string; fetchImpl?: typeof fetch }): SttProvider {
  const doFetch = opts.fetchImpl ?? fetch;
  return {
    name: 'openai',
    async transcribe({ bytes, mime }) {
      const form = new FormData();
      form.set('file', new Blob([bytes], { type: mime }), `voice.${EXT[mime] ?? 'webm'}`);
      form.set('model', opts.model);
      form.set('language', 'ko');
      form.set('response_format', 'json');
      let res: Response;
      try {
        res = await doFetch(ENDPOINT, {
          method: 'POST',
          headers: { authorization: `Bearer ${opts.apiKey}` },
          body: form,
          signal: AbortSignal.timeout(TIMEOUT_MS),
        });
      } catch (err) {
        console.error('[api] stt request failed', { provider: 'openai', reason: (err as Error)?.name ?? 'unknown' });
        throw new HttpError('UNAVAILABLE');
      }
      if (!res.ok) {
        console.error('[api] stt request failed', { provider: 'openai', status: res.status });
        throw new HttpError(res.status === 400 ? 'AUDIO_INVALID' : 'UNAVAILABLE');
      }
      const body = (await res.json().catch(() => null)) as { text?: unknown } | null;
      if (typeof body?.text !== 'string') throw new HttpError('UNAVAILABLE');
      return body.text;
    },
  };
}
