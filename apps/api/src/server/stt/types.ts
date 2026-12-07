import type { VoiceMimeType, VoiceProvider } from '@youp/core/contracts/voice';

export interface SttInput {
  /** 메모리에만 있는 음성. 공급자는 저장·로그하지 않는다. */
  bytes: Uint8Array<ArrayBuffer>;
  mime: VoiceMimeType;
  durationSec: number;
}

/** 받아쓰기 공급자. 실패는 HttpError('UNAVAILABLE')로 던진다. */
export interface SttProvider {
  readonly name: VoiceProvider;
  transcribe(input: SttInput): Promise<string>;
}
