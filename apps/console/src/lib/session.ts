'use client';

import { createSessionStore, type MockOperatorLoginRequest } from '@youp/core';

/** 운영자 세션(토큰). 실제 로그인(Supabase Auth)으로 바꿔도 getToken 자리는 같다. */
export const session = createSessionStore('youp.console.session');

export type ConsoleRole = MockOperatorLoginRequest['orgRole'];

/** 로그인 때 고른 역할 — 사이드바 표시용으로만 쓴다. 권한 판단은 api·DB가 한다. */
const ROLE_KEY = 'youp.console.displayRole';

export const ROLE_LABEL: Record<ConsoleRole, string> = {
  admin: '관리자',
  manager: '담당자',
  viewer: '보기 전용',
};

export function getDisplayRole(): ConsoleRole | null {
  if (typeof window === 'undefined') return null;
  const value = window.localStorage.getItem(ROLE_KEY);
  return value === 'admin' || value === 'manager' || value === 'viewer' ? value : null;
}

export function setDisplayRole(role: ConsoleRole) {
  window.localStorage.setItem(ROLE_KEY, role);
}

/** api가 401을 돌려주면 이 이벤트로 가드가 `/login`으로 보낸다. */
export const UNAUTHORIZED_EVENT = 'youp:console-unauthorized';

/** 세션과 표시용 역할을 지운다. */
export function clearSession() {
  session.clear();
  if (typeof window !== 'undefined') window.localStorage.removeItem(ROLE_KEY);
}
