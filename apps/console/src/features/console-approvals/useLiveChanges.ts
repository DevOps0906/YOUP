'use client';

import { useEffect, useRef, useState } from 'react';
import { openLiveStream, LiveStreamError } from '@youp/core/clients/live';
import { ApiRequestError } from '@youp/core';
import { createYoupClient, subscribeOrgLive, type LiveStatus, type SupabaseClient } from '@youp/supabase';
import { API_BASE_URL, handleUnauthorized } from '@/lib/api';
import { session } from '@/lib/session';

export type { LiveStatus };

/**
 * 실시간 원천 (ADR 0009). 기본은 api SSE(`/api/admin/live`).
 * Supabase를 띄우면 `NEXT_PUBLIC_LIVE_SOURCE=supabase` + `NEXT_PUBLIC_SUPABASE_URL`·`NEXT_PUBLIC_SUPABASE_ANON_KEY`.
 * `off`면 실시간 없이 주기 새로 고침만.
 */
type LiveSource = 'api' | 'supabase' | 'off';
const SOURCE: LiveSource = (() => {
  const v = process.env.NEXT_PUBLIC_LIVE_SOURCE;
  return v === 'supabase' || v === 'off' ? v : 'api';
})();

const MAX_BACKOFF_MS = 30_000;
/** 짧은 시간에 몰린 변경은 한 번만 다시 읽는다 */
const COALESCE_MS = 300;

let supabase: SupabaseClient | undefined;
function supabaseClient(): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return null;
  supabase ??= createYoupClient(url, key);
  return supabase;
}

function connectApi(onChange: () => void, setStatus: (s: LiveStatus) => void): () => void {
  const ac = new AbortController();
  let delay = 1_000;
  let timer: number | undefined;

  const run = async () => {
    if (ac.signal.aborted) return;
    try {
      await openLiveStream(
        { baseUrl: API_BASE_URL, getToken: session.getToken, devUserId: process.env.NEXT_PUBLIC_DEV_OPERATOR_ID },
        {
          onOpen: () => {
            delay = 1_000;
            setStatus('live');
            onChange(); // 끊긴 사이의 변경을 놓치지 않게 한 번 다시 읽는다
          },
          onEvent: () => onChange(),
        },
        ac.signal,
      );
      // 서버가 수명 끝으로 닫음 → 바로 다시 연다
      if (!ac.signal.aborted) timer = window.setTimeout(run, 500);
    } catch (err) {
      if (ac.signal.aborted) return;
      setStatus('offline');
      if (err instanceof LiveStreamError && err.status === 401) {
        handleUnauthorized(new ApiRequestError('UNAUTHORIZED', 'live', 401));
        return;
      }
      if (err instanceof LiveStreamError && err.status === 403) return; // 운영자가 아니면 다시 시도하지 않는다
      timer = window.setTimeout(run, delay);
      delay = Math.min(delay * 2, MAX_BACKOFF_MS);
    }
  };

  setStatus('connecting');
  void run();
  return () => {
    ac.abort();
    if (timer !== undefined) window.clearTimeout(timer);
  };
}

/**
 * 기관 현황이 바뀌면 onChange를 부른다. 연결 상태를 돌려준다(offline이면 화면은 주기 새로 고침에 기댄다).
 * orgId가 없으면(첫 응답 전) 연결하지 않는다.
 */
export function useLiveChanges(orgId: string | undefined, onChange: () => void): LiveStatus {
  const [status, setStatus] = useState<LiveStatus>(SOURCE === 'off' ? 'offline' : 'connecting');
  const onChangeRef = useRef(onChange);
  useEffect(() => {
    onChangeRef.current = onChange;
  });

  useEffect(() => {
    if (!orgId || SOURCE === 'off') return;
    let pending: number | undefined;
    const fire = () => {
      if (pending !== undefined) return;
      pending = window.setTimeout(() => {
        pending = undefined;
        onChangeRef.current();
      }, COALESCE_MS);
    };

    let stop: () => void;
    if (SOURCE === 'supabase') {
      const client = supabaseClient();
      if (!client) {
        console.warn('[console] NEXT_PUBLIC_LIVE_SOURCE=supabase인데 Supabase 주소·anon 키가 없어 실시간을 끕니다');
        setStatus('offline');
        return;
      }
      stop = subscribeOrgLive(client, orgId, session.getToken(), fire, setStatus);
    } else {
      stop = connectApi(fire, setStatus);
    }
    return () => {
      stop();
      if (pending !== undefined) window.clearTimeout(pending);
    };
  }, [orgId]);

  return status;
}
