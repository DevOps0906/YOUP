'use client';

import { useCallback, useEffect, useState } from 'react';
import type { DependencyList } from 'react';
import { handleAuthError } from './session';

export interface ApiState<T> {
  data: T | undefined;
  error: unknown;
  loading: boolean;
  reload: () => void;
}

/** 화면 데이터 한 건을 불러온다. fn이 null이면 부르지 않는다(필수 쿼리 값이 없을 때). */
export function useApi<T>(fn: (() => Promise<T>) | null, deps: DependencyList): ApiState<T> {
  const [data, setData] = useState<T | undefined>(undefined);
  const [error, setError] = useState<unknown>(undefined);
  const [loading, setLoading] = useState(fn !== null);
  const [nonce, setNonce] = useState(0);

  useEffect(() => {
    if (!fn) {
      setLoading(false);
      return;
    }
    let alive = true;
    setLoading(true);
    setError(undefined);
    fn().then(
      (result) => {
        if (!alive) return;
        setData(result);
        setLoading(false);
      },
      (err: unknown) => {
        if (!alive) return;
        handleAuthError(err);
        setError(err);
        setLoading(false);
      },
    );
    return () => {
      alive = false;
    };
  }, [...deps, nonce]);

  const reload = useCallback(() => setNonce((n) => n + 1), []);
  return { data, error, loading, reload };
}
