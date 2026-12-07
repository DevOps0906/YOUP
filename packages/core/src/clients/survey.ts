import type { Requester } from '../client';
import * as s from '../contracts/survey';

/** 명세 02·03 클라이언트 (앱: `createSurveyApi(requester)`) */
export const createSurveyApi = ({ request }: Requester) => ({
  profile: () => request(s.ProfilePrefsResponse, 'GET', '/api/profile'),
  updateProfile: (body: s.UpdateProfileRequest) => request(s.ProfilePrefsResponse, 'PATCH', '/api/profile', body),
  survey: (code: s.SurveyCode) => request(s.SurveyDetailResponse, 'GET', `/api/survey/${encodeURIComponent(code)}`),
  saveSurvey: (code: Exclude<s.SurveyCode, 'mbti'>, body: s.SaveSurveyRequest) =>
    request(s.SaveSurveyResponse, 'PUT', `/api/survey/${encodeURIComponent(code)}`, body),
  saveMbti: (body: s.SaveMbtiRequest) => request(s.SaveMbtiResponse, 'PUT', '/api/mbti', body),
  admin: {
    surveys: () => request(s.AdminSurveysResponse, 'GET', '/api/admin/surveys'),
  },
});

export type SurveyApi = ReturnType<typeof createSurveyApi>;
