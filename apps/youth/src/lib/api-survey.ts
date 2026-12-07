import { createSurveyApi } from '@youp/core/clients/survey';
import { requester } from './api';

/** 첫 화면 선택값 · MBTI 성향 테스트 · 생활 설문 · 상태 체크(명세 02·03) api */
export const surveyApi = createSurveyApi(requester);
