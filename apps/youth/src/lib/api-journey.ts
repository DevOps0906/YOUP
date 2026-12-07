import { createJourneyApi } from '@youp/core/clients/journey';
import { requester } from './api';

/** 명세 06 · 09: 이동 비용 · 신청 · 다음 걸음 · 다이어리 */
export const journeyApi = createJourneyApi(requester);
