'use client';

import { Spinner } from '@youp/ui';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { SIGNED_OUT_EVENT, session } from '@/lib/session';

/** 로그인이 필요한 화면. 세션이 없거나 끊기면 /signup으로 보낸다(정적 빌드라 클라이언트에서 확인). */
export function AuthGuard({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [signedIn, setSignedIn] = useState(false);

  useEffect(() => {
    const check = () => {
      if (session.get()) {
        setSignedIn(true);
      } else {
        setSignedIn(false);
        router.replace('/signup');
      }
    };
    check();
    window.addEventListener(SIGNED_OUT_EVENT, check);
    window.addEventListener('storage', check);
    return () => {
      window.removeEventListener(SIGNED_OUT_EVENT, check);
      window.removeEventListener('storage', check);
    };
  }, [router]);

  if (!signedIn) {
    return (
      <div aria-busy="true" className="flex justify-center px-5 pt-14">
        <Spinner label="로그인 확인 중" />
      </div>
    );
  }
  return <>{children}</>;
}
