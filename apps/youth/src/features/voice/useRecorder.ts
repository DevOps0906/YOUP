'use client';

import { VOICE_LIMITS } from '@youp/core/contracts/voice';
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';

export interface Recording {
  audio: Blob;
  durationSec: number;
}

export type RecorderError = 'denied' | 'failed';

const PREFERRED_TYPES = ['audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus', 'audio/mp4'] as const;

/** https·localhost(보안 컨텍스트) + MediaRecorder가 있을 때만 마이크를 보인다. */
function isSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    window.isSecureContext &&
    typeof window.MediaRecorder !== 'undefined' &&
    typeof navigator.mediaDevices?.getUserMedia === 'function'
  );
}

const noop = () => () => {};

export function useRecorderSupported(): boolean {
  return useSyncExternalStore(noop, isSupported, () => false);
}

function pickMimeType(): string | undefined {
  return PREFERRED_TYPES.find((t) => MediaRecorder.isTypeSupported(t));
}

/**
 * 녹음(최대 60초, 자동 종료). 녹음 조각은 메모리에만 두고, 끝나면 onDone으로 한 번 넘긴 뒤 버린다.
 * 화면을 떠나면 마이크를 끄고 녹음도 버린다.
 */
export function useRecorder(onDone: (rec: Recording) => void) {
  const [recording, setRecording] = useState(false);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const timerRef = useRef<number | null>(null);
  const discardRef = useRef(false);
  const onDoneRef = useRef(onDone);
  useEffect(() => {
    onDoneRef.current = onDone;
  }, [onDone]);

  const release = useCallback(() => {
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    timerRef.current = null;
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    recorderRef.current = null;
  }, []);

  const stop = useCallback(() => {
    const rec = recorderRef.current;
    if (rec && rec.state !== 'inactive') rec.stop();
  }, []);

  const start = useCallback(async (): Promise<RecorderError | null> => {
    if (recorderRef.current) return null;
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch (err) {
      const name = (err as DOMException | null)?.name;
      return name === 'NotAllowedError' || name === 'SecurityError' ? 'denied' : 'failed';
    }
    let rec: MediaRecorder;
    try {
      const mimeType = pickMimeType();
      // 32kbps: 말소리에 충분하고 60초 ≈ 240KB (api는 160kbps를 넘는 크기를 60초 초과로 본다)
      rec = new MediaRecorder(stream, { audioBitsPerSecond: 32_000, ...(mimeType ? { mimeType } : {}) });
    } catch {
      stream.getTracks().forEach((t) => t.stop());
      return 'failed';
    }
    let chunks: Blob[] = [];
    const startedAt = performance.now();
    discardRef.current = false;
    rec.ondataavailable = (e) => {
      if (e.data.size > 0) chunks.push(e.data);
    };
    rec.onstop = () => {
      const durationSec = Math.min((performance.now() - startedAt) / 1000, VOICE_LIMITS.maxSeconds);
      const audio = new Blob(chunks, { type: rec.mimeType || 'audio/webm' });
      chunks = [];
      release();
      setRecording(false);
      if (!discardRef.current && audio.size > 0) onDoneRef.current({ audio, durationSec });
    };
    streamRef.current = stream;
    recorderRef.current = rec;
    rec.start();
    setRecording(true);
    timerRef.current = window.setTimeout(stop, VOICE_LIMITS.maxSeconds * 1000);
    return null;
  }, [release, stop]);

  useEffect(
    () => () => {
      discardRef.current = true;
      stop();
      release();
    },
    [release, stop],
  );

  return { recording, start, stop };
}
