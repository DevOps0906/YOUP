'use client';

import { useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { clearSession } from '@/lib/session';

export function useLogout() {
  const router = useRouter();
  return useCallback(() => {
    clearSession();
    router.replace('/login');
  }, [router]);
}
