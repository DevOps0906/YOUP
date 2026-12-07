'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { Spinner } from '@youp/ui';
import { UNAUTHORIZED_EVENT, session } from '@/lib/session';

/** 정적 export라 서버 가드가 없다. 세션이 없거나 api가 401을 주면 `/login`으로 보낸다. */
export function AuthGuard({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (!session.get()) {
      router.replace('/login');
      return;
    }
    setReady(true);
    const onUnauthorized = () => {
      setReady(false);
      router.replace('/login');
    };
    window.addEventListener(UNAUTHORIZED_EVENT, onUnauthorized);
    return () => window.removeEventListener(UNAUTHORIZED_EVENT, onUnauthorized);
  }, [router]);

  if (!ready) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-bg-console">
        <Spinner label="로그인 확인 중" />
      </div>
    );
  }
  return children;
}
