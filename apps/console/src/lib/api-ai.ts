import { createAiApi } from '@youp/core/clients/ai';
import { requester } from './api';

/** 행사·미션 · AI 에이전트(명세 05·11·12) api */
export const aiApi = createAiApi(requester);
