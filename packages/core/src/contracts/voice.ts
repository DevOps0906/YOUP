import { z } from 'zod';

/** 음성 소감(명세 13 V1) 제한. 앱과 api가 같은 값을 쓴다. */
export const VOICE_LIMITS = {
  maxSeconds: 60,
  maxBytes: 2 * 1024 * 1024,
  perMinute: 5,
  maxChars: 200,
  mimeTypes: ['audio/webm', 'audio/ogg', 'audio/mp4', 'audio/wav'],
} as const;

export type VoiceMimeType = (typeof VOICE_LIMITS.mimeTypes)[number];

/**
 * POST /api/voice/transcribe — multipart
 * - `audio`: 녹음 파일(위 mime만, 2MB 이하)
 * - `durationSec`: 앱이 잰 녹음 길이(초)
 * - `consent`: '1' (처음 1회 동의 안내를 본 뒤에만 보낸다)
 * 음성 원본은 서버에서 글로 바꾼 뒤 바로 버린다(ADR 0007).
 */
export const VoiceTranscribeFields = z.object({
  durationSec: z.coerce.number().nonnegative(),
  consent: z.literal('1'),
});

export const VoiceProvider = z.enum(['openai', 'mock']);
export type VoiceProvider = z.infer<typeof VoiceProvider>;

export const VoiceTranscribeResponse = z.object({
  /** 받아쓴 글(전화번호·이메일·주민번호는 '[가림]'으로 바뀐 뒤, 200자 이내) */
  text: z.string().max(VOICE_LIMITS.maxChars),
  durationSec: z.number().nonnegative(),
  /** mock이면 화면에 '테스트 받아쓰기' 표시 */
  provider: VoiceProvider,
  /** 개인정보 패턴을 가렸는지 */
  masked: z.boolean(),
});
export type VoiceTranscribeResponse = z.infer<typeof VoiceTranscribeResponse>;
