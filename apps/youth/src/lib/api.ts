import { createApiClient, createRequester } from '@youp/core';
import { session } from './session';

/**
 * 청년 앱 api. 기능별 클라이언트는 `src/lib/api-<명세 slug>.ts`에서
 * `create<기능>Api(requester)`(`@youp/core/clients/<slug>`)로 만든다 — 이 파일은 고치지 않는다.
 */
export const requester = createRequester({
  baseUrl: process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:8000',
  getToken: session.getToken,
  devUserId: process.env.NEXT_PUBLIC_DEV_USER_ID,
});

export const api = createApiClient(requester);
