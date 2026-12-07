'use client';

import { useRouter } from 'next/navigation';
import { useCallback } from 'react';

/** 뒤로 가기. 바로 열린 화면이면(이전 기록 없음) fallback 경로로 간다. */
export function useBack(fallback: string): () => void {
  const router = useRouter();
  return useCallback(() => {
    if (window.history.length > 1) router.back();
    else router.push(fallback);
  }, [router, fallback]);
}
