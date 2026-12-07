'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { ApiRequestError, createApiClient, createRequester } from '@youp/core';
import { UNAUTHORIZED_EVENT, clearSession, session } from './session';

export const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:8000';

/**
 * 세션 토큰이 있으면 Authorization으로 보낸다.
 * 토큰이 없을 때만 개발용 사용자 ID(x-dev-user, api AUTH_DEV_BYPASS=1에서만 인정)를 쓴다.
 * 기능별 클라이언트는 `src/lib/api-<명세 slug>.ts`에서 `create<기능>Api(requester)`로 만든다 — 이 부분은 고치지 않는다.
 */
export const requester = createRequester({
  baseUrl: API_BASE_URL,
  getToken: session.getToken,
  devUserId: process.env.NEXT_PUBLIC_DEV_OPERATOR_ID,
});

export const api = createApiClient(requester);

/** 401이면 세션을 지우고 가드에 알린다(가드가 `/login`으로 보냄). 처리했으면 true. */
export function handleUnauthorized(error: unknown): boolean {
  if (!(error instanceof ApiRequestError) || error.status !== 401) return false;
  clearSession();
  window.dispatchEvent(new Event(UNAUTHORIZED_EVENT));
  return true;
}

const CHANGED_EVENT = 'youp:console-data-changed';

/** 승인·보류 결정 뒤 사이드바 배지 등 다른 화면 데이터를 다시 불러오게 알린다. */
export function notifyDataChanged() {
  window.dispatchEvent(new Event(CHANGED_EVENT));
}

/** 화면에 보여 줄 오류 문장. 서버 원문(영문)은 그대로 쓰지 않는다. */
export function errorMessage(error: unknown): string {
  if (error instanceof ApiRequestError) {
    if (error.status === 401) return '로그인이 필요해요. 다시 로그인한 뒤 시도해 주세요.';
    if (error.status === 403) return '이 작업을 할 권한이 없어요.';
    if (error.status === 404) return '대상을 찾지 못했어요. 이미 처리됐을 수 있어요.';
    if (error.status === 409) return '이미 처리된 항목이에요. 목록을 새로 고쳐 주세요.';
    if (error.status >= 500) return '서버에 문제가 생겼어요. 잠시 뒤 다시 시도해 주세요.';
    return '요청을 처리하지 못했어요.';
  }
  if (error instanceof TypeError) return '서버에 연결하지 못했어요. 네트워크를 확인해 주세요.';
  return '데이터 형식이 맞지 않아요. 잠시 뒤 다시 시도해 주세요.';
}

export interface ApiState<T> {
  data: T | undefined;
  error: unknown;
  loading: boolean;
  reload: () => void;
}

interface UseApiOptions {
  /** 주기적으로 다시 불러오기(ms) */
  intervalMs?: number;
}

/** 작은 데이터 훅. key가 바뀌면 다시 불러오고, 늦게 도착한 이전 응답은 버린다. */
export function useApi<T>(key: string, fetcher: () => Promise<T>, options: UseApiOptions = {}): ApiState<T> {
  const { intervalMs } = options;
  const [data, setData] = useState<T | undefined>(undefined);
  const [error, setError] = useState<unknown>(null);
  const [loading, setLoading] = useState(true);
  const fetcherRef = useRef(fetcher);
  const seq = useRef(0);

  useEffect(() => {
    fetcherRef.current = fetcher;
  });

  const load = useCallback(() => {
    const id = ++seq.current;
    setLoading(true);
    fetcherRef.current().then(
      (value) => {
        if (id !== seq.current) return;
        setData(value);
        setError(null);
        setLoading(false);
      },
      (err: unknown) => {
        if (id !== seq.current) return;
        handleUnauthorized(err);
        setError(err);
        setLoading(false);
      },
    );
  }, []);

  useEffect(() => {
    setData(undefined);
    load();
    const onChanged = () => load();
    window.addEventListener(CHANGED_EVENT, onChanged);
    const timer = intervalMs ? window.setInterval(load, intervalMs) : undefined;
    return () => {
      seq.current++;
      window.removeEventListener(CHANGED_EVENT, onChanged);
      if (timer !== undefined) window.clearInterval(timer);
    };
  }, [key, intervalMs, load]);

  return { data, error, loading, reload: load };
}
