import { createJourneyApi } from '@youp/core/clients/journey';
import { requester } from './api';

/** 명세 09: 단계·사다리(읽기 전용) */
export const journeyApi = createJourneyApi(requester);
