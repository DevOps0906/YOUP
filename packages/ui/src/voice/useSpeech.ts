'use client';

import { useCallback, useEffect, useId, useRef, useSyncExternalStore } from 'react';

/**
 * 음성으로 듣기 V0 — 브라우저 speechSynthesis만 쓴다(서버 전송·녹음 없음, 명세 13 · ADR 0007 · UI 명세 6장).
 * 누를 때만 읽고(자동 재생 없음), 화면 전체에서 한 번에 하나만 읽는다. 언마운트·pagehide 시 멈춘다.
 * 읽는 문장 변환(toSpeechText 등)은 앱이 transform으로 넘긴다(ui는 @youp/core에 의존하지 않음).
 */

export const DEFAULT_SPEECH_RATE = 0.95;

export interface UseSpeechOptions {
  /** 말 빠르기(기본 0.95, ‘천천히’ 0.85) */
  rate?: number;
  /** false면 speak가 아무것도 하지 않고, 읽는 중이면 멈춘다(기본 true) */
  enabled?: boolean;
  /** 화면 글 → 읽을 문장 배열. 기본: 문장부호 뒤에서 나누기만 */
  transform?: (text: string) => string[];
}

export interface Speech {
  supported: boolean;
  enabled: boolean;
  speaking: boolean;
  speak: (text: string) => void;
  stop: () => void;
}

export function defaultSpeechTransform(text: string): string[] {
  return text
    .split(/(?<=[.?!])\s+/)
    .map((part) => part.trim())
    .filter((part) => part.length > 0);
}

const noopSubscribe = () => () => {};

function isSupported(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window;
}

/* 모듈 전역 소유자: 화면 전체에서 한 번에 하나만 읽는다 */
let owner: string | null = null;
let run = 0;
const ownerListeners = new Set<() => void>();

function setOwner(next: string | null) {
  owner = next;
  ownerListeners.forEach((listener) => listener());
}

function subscribeOwner(listener: () => void) {
  ownerListeners.add(listener);
  return () => {
    ownerListeners.delete(listener);
  };
}

function getOwner() {
  return owner;
}

function getServerOwner() {
  return null;
}

function stopAll() {
  run += 1;
  if (isSupported()) window.speechSynthesis.cancel();
  setOwner(null);
}

function pickKoreanVoice(): SpeechSynthesisVoice | null {
  const voices = window.speechSynthesis.getVoices();
  return voices.find((v) => v.lang === 'ko-KR') ?? voices.find((v) => v.lang.toLowerCase().startsWith('ko')) ?? null;
}

function speakAs(id: string, parts: string[], rate: number) {
  if (!isSupported()) return;
  const synth = window.speechSynthesis;
  synth.cancel();
  const myRun = ++run;
  if (parts.length === 0) {
    setOwner(null);
    return;
  }
  const voice = pickKoreanVoice();
  setOwner(id);
  // 문장 큐: 모두 넣어 두면 첫 문장은 바로 읽기 시작한다
  parts.forEach((part, i) => {
    const utterance = new SpeechSynthesisUtterance(part);
    utterance.lang = 'ko-KR';
    if (voice) utterance.voice = voice;
    utterance.rate = rate;
    utterance.pitch = 1;
    const finish = () => {
      if (run === myRun) setOwner(null);
    };
    if (i === parts.length - 1) utterance.onend = finish;
    utterance.onerror = finish;
    synth.speak(utterance);
  });
}

/** 화면 글을 소리로 읽는다. */
export function useSpeech({
  rate = DEFAULT_SPEECH_RATE,
  enabled = true,
  transform = defaultSpeechTransform,
}: UseSpeechOptions = {}): Speech {
  const id = useId();
  const supported = useSyncExternalStore(noopSubscribe, isSupported, () => false);
  const current = useSyncExternalStore(subscribeOwner, getOwner, getServerOwner);

  const optionsRef = useRef({ rate, enabled, transform });
  useEffect(() => {
    optionsRef.current = { rate, enabled, transform };
  }, [rate, enabled, transform]);

  const speak = useCallback(
    (text: string) => {
      const options = optionsRef.current;
      if (!options.enabled) return;
      speakAs(id, options.transform(text), options.rate);
    },
    [id],
  );

  const stop = useCallback(() => {
    if (owner === id) stopAll();
  }, [id]);

  useEffect(() => {
    if (!enabled && owner === id) stopAll();
  }, [enabled, id]);

  useEffect(() => {
    const onLeave = () => {
      if (owner === id) stopAll();
    };
    window.addEventListener('pagehide', onLeave);
    return () => {
      window.removeEventListener('pagehide', onLeave);
      onLeave();
    };
  }, [id]);

  return { supported, enabled, speaking: current === id, speak, stop };
}
