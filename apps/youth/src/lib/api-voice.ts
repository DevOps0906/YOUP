import { createVoiceApi } from '@youp/core/clients/voice';
import { requester } from './api';

/** 음성 소감(명세 13 V1) api */
export const voiceApi = createVoiceApi(requester);
