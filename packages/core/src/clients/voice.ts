import type { Requester } from '../client';
import { VoiceTranscribeResponse } from '../contracts/voice';

export interface TranscribeInput {
  audio: Blob;
  durationSec: number;
}

/** 음성 소감(명세 13 V1) 클라이언트. 동의한 뒤에만 부른다(consent=1). */
export const createVoiceApi = ({ upload }: Requester) => ({
  transcribe: ({ audio, durationSec }: TranscribeInput) => {
    const form = new FormData();
    const ext = audio.type.includes('ogg') ? 'ogg' : audio.type.includes('mp4') ? 'm4a' : audio.type.includes('wav') ? 'wav' : 'webm';
    form.set('audio', audio, `voice.${ext}`);
    form.set('durationSec', String(Math.round(durationSec * 10) / 10));
    form.set('consent', '1');
    return upload(VoiceTranscribeResponse, '/api/voice/transcribe', form);
  },
});

export type VoiceApi = ReturnType<typeof createVoiceApi>;
