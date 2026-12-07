import { createAiApi } from '@youp/core/clients/ai';
import { requester } from './api';

/** 추천 이유 · ‘맞지 않아요’(명세 04) api */
export const aiApi = createAiApi(requester);
