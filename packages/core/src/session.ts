/**
 * 브라우저 세션 저장(localStorage). 앱·콘솔이 서로 다른 key를 쓴다.
 * 만료된 토큰은 읽을 때 지운다. 실제 로그인(Supabase Auth)으로 바꿔도 getToken 자리는 같다.
 */
export interface StoredSession {
  accessToken: string;
  expiresAt: string;
  userId: string;
  mode: 'mock' | 'supabase';
}

export function createSessionStore(key: string) {
  const available = () => typeof window !== 'undefined' && !!window.localStorage;

  function get(): StoredSession | null {
    if (!available()) return null;
    try {
      const raw = window.localStorage.getItem(key);
      if (!raw) return null;
      const s = JSON.parse(raw) as StoredSession;
      if (!s.accessToken || Date.parse(s.expiresAt) <= Date.now()) {
        window.localStorage.removeItem(key);
        return null;
      }
      return s;
    } catch {
      window.localStorage.removeItem(key);
      return null;
    }
  }

  return {
    get,
    getToken: (): string | null => get()?.accessToken ?? null,
    set(session: StoredSession) {
      if (available()) window.localStorage.setItem(key, JSON.stringify(session));
    },
    clear() {
      if (available()) window.localStorage.removeItem(key);
    },
  };
}

export type SessionStore = ReturnType<typeof createSessionStore>;
