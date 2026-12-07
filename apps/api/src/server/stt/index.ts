import { HttpError } from '../errors';
import { mockStt } from './mock';
import { createOpenAiStt } from './openai';
import type { SttProvider } from './types';

export type { SttInput, SttProvider } from './types';

export interface SttEnv {
  NODE_ENV?: string;
  STT_PROVIDER?: string;
  OPENAI_API_KEY?: string;
  OPENAI_STT_MODEL?: string;
}

/**
 * 받아쓰기 공급자 고르기.
 * - `STT_PROVIDER=mock` 또는 `OPENAI_API_KEY` 없음 → mock(시연용)
 * - 운영(production)에서는 mock 금지 → UNAVAILABLE (화면은 글 입력으로 안내)
 */
export function selectStt(env: SttEnv = process.env): SttProvider {
  const wantMock = env.STT_PROVIDER === 'mock' || !env.OPENAI_API_KEY;
  if (wantMock) {
    if (env.NODE_ENV === 'production') throw new HttpError('UNAVAILABLE');
    return mockStt;
  }
  return createOpenAiStt({ apiKey: env.OPENAI_API_KEY!, model: env.OPENAI_STT_MODEL || 'whisper-1' });
}
