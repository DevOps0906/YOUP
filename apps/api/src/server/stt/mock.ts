import type { SttProvider } from './types';

/** 시연용 예문. 실제 소리와 상관없이 길이에 따라 하나를 고른다. */
export const MOCK_SENTENCES = [
  '생각보다 편안했어요.',
  '처음 가 봤는데 분위기가 좋았어요. 다음에도 가 보고 싶어요.',
  '사람이 조금 많아서 긴장했지만, 작품을 천천히 볼 수 있어서 좋았어요. 다음에는 친구와 함께 가 보고 싶어요.',
] as const;

export function mockSentence(durationSec: number): string {
  if (durationSec < 5) return MOCK_SENTENCES[0];
  if (durationSec < 15) return MOCK_SENTENCES[1];
  return MOCK_SENTENCES[2];
}

/** STT 키가 없을 때 쓰는 테스트 받아쓰기(운영 금지). */
export const mockStt: SttProvider = {
  name: 'mock',
  transcribe: async ({ durationSec }) => mockSentence(durationSec),
};
