'use client';

import { useSyncExternalStore } from 'react';

/**
 * 음성 소감 동의(이 기기 localStorage). 서버는 요청마다 consent=1을 확인한다.
 * 동의 시각만 남기고, 음성·글은 저장하지 않는다.
 */
const STORAGE_KEY = 'youp.youth.voiceConsent';

let cache: boolean | null = null;
const listeners = new Set<() => void>();

function read(): boolean {
  if (cache !== null) return cache;
  try {
    cache = Boolean(window.localStorage.getItem(STORAGE_KEY));
  } catch {
    cache = false;
  }
  return cache;
}

function write(value: boolean) {
  cache = value;
  try {
    if (value) window.localStorage.setItem(STORAGE_KEY, new Date().toISOString());
    else window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // 저장이 막혀도 이번 화면에서는 적용한다
  }
  listeners.forEach((l) => l());
}

export const grantVoiceConsent = () => write(true);
export const revokeVoiceConsent = () => write(false);

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useVoiceConsent(): boolean {
  return useSyncExternalStore(subscribe, read, () => false);
}
