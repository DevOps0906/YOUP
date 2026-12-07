import { createSurveyApi } from '@youp/core/clients/survey';
import { requester } from './api';

/** 설문 응답 집계(명세 03) api */
export const surveyApi = createSurveyApi(requester);
