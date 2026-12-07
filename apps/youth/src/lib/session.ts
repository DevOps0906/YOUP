import { ApiRequestError, createSessionStore } from '@youp/core';

/** 청년 앱 로그인 세션(localStorage). 실제 로그인으로 바꿔도 getToken 자리는 같다. */
export const session = createSessionStore('youp.youth.session');

/** 세션이 끊겼을 때 AuthGuard가 듣는 이벤트 */
export const SIGNED_OUT_EVENT = 'youp:signed-out';

/** api가 401을 주면 세션을 지우고 가입 화면으로 보낸다. 처리했으면 true. */
export function handleAuthError(err: unknown): boolean {
  if (!(err instanceof ApiRequestError) || err.status !== 401) return false;
  session.clear();
  if (typeof window !== 'undefined') window.dispatchEvent(new Event(SIGNED_OUT_EVENT));
  return true;
}
