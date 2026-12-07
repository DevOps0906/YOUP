'use client';

import { useSyncExternalStore } from 'react';

/**
 * 음성으로 듣기 설정(이 기기 localStorage에만 저장).
 * 읽기 자체는 @youp/ui의 useSpeech·ListenButton이 하고, 앱은 켜기·빠르기만 넘긴다.
 */

export type VoiceRate = 'slow' | 'normal' | 'fast';

export interface VoiceSettings {
  enabled: boolean;
  rate: VoiceRate;
}

export const VOICE_RATES: Record<VoiceRate, number> = { slow: 0.85, normal: 0.95, fast: 1.1 };

const STORAGE_KEY = 'youp.youth.voice';
const DEFAULT_SETTINGS: VoiceSettings = { enabled: true, rate: 'normal' };

let settingsCache: VoiceSettings | null = null;
const settingsListeners = new Set<() => void>();

function readSettings(): VoiceSettings {
  if (settingsCache) return settingsCache;
  let next = DEFAULT_SETTINGS;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<VoiceSettings>;
      next = {
        enabled: typeof parsed.enabled === 'boolean' ? parsed.enabled : DEFAULT_SETTINGS.enabled,
        rate: parsed.rate && parsed.rate in VOICE_RATES ? parsed.rate : DEFAULT_SETTINGS.rate,
      };
    }
  } catch {
    next = DEFAULT_SETTINGS;
  }
  settingsCache = next;
  return next;
}

/** 설정을 바꾼다. 끄면 읽는 중인 버튼은 ui useSpeech가 enabled=false를 받아 스스로 멈춘다. */
export function setVoiceSettings(patch: Partial<VoiceSettings>): void {
  const next = { ...readSettings(), ...patch };
  settingsCache = next;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // 저장이 막혀도 이번 화면에서는 적용한다
  }
  settingsListeners.forEach((l) => l());
}

function subscribeSettings(listener: () => void) {
  settingsListeners.add(listener);
  return () => {
    settingsListeners.delete(listener);
  };
}

export function useVoiceSettings(): VoiceSettings {
  return useSyncExternalStore(subscribeSettings, readSettings, () => DEFAULT_SETTINGS);
}
