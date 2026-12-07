import { createApiClient } from '@youp/core';
import { session } from './session';

/** 청년 앱 api 클라이언트. 세션 토큰이 없을 때만 개발용 devUserId를 쓴다. */
export const api = createApiClient({
  baseUrl: process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:8000',
  getToken: session.getToken,
  devUserId: process.env.NEXT_PUBLIC_DEV_USER_ID,
});
