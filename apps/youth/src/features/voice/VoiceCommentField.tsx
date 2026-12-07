'use client';

import type { VoiceTranscribeResponse } from '@youp/core/contracts/voice';
import { MicButton, Notice, VoiceStatus } from '@youp/ui';
import type { VoiceState } from '@youp/ui';
import { useCallback, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { voiceApi } from '@/lib/api-voice';
import { errorCode, errorText } from '@/lib/errors';
import { handleAuthError } from '@/lib/session';
import { grantVoiceConsent, useVoiceConsent } from './consent';
import { TranscriptReview } from './TranscriptReview';
import { useRecorder, useRecorderSupported } from './useRecorder';
import type { Recording } from './useRecorder';
import { VoiceConsentSheet } from './VoiceConsentSheet';

export interface VoiceCommentFieldProps {
  /** 입력란 라벨(<label>) */
  label: ReactNode;
  /** 기존 소감 입력란(textarea) */
  children: ReactNode;
  /** 입력란 바로 아래 도움말(글자 수 등) */
  help?: ReactNode;
  /** ‘이 글로 쓰기’를 누르면 입력란을 채운다. 보내기는 화면의 기존 버튼으로만. */
  onUse: (text: string) => void;
}

const STATUS_LABEL: Partial<Record<VoiceState, string>> = {
  idle: '말하기',
  thinking: '글로 바꾸는 중',
};

/**
 * 한 줄 소감 + 음성 소감(명세 13 V1). 입력란 오른쪽 MicButton(sm) + VoiceStatus.
 * 마이크를 쓸 수 없는 브라우저(보안 컨텍스트 아님·MediaRecorder 없음)면 글 입력만 보인다.
 */
export function VoiceCommentField({ label, children, help, onUse }: VoiceCommentFieldProps) {
  const supported = useRecorderSupported();
  const consented = useVoiceConsent();
  const [status, setStatus] = useState<VoiceState>('idle');
  const [notice, setNotice] = useState<string | null>(null);
  const [review, setReview] = useState<(VoiceTranscribeResponse & { key: number }) | null>(null);
  const [askConsent, setAskConsent] = useState(false);
  const seq = useRef(0);

  const transcribe = useCallback(async (rec: Recording) => {
    setStatus('thinking');
    const id = ++seq.current;
    try {
      const res = await voiceApi.transcribe(rec);
      if (id !== seq.current) return;
      setReview({ ...res, key: id });
      setStatus('idle');
    } catch (err) {
      if (id !== seq.current) return;
      if (handleAuthError(err)) return;
      if (errorCode(err) === 'CONSENT_REQUIRED') setAskConsent(true);
      setStatus('retry');
      setNotice(errorText(err));
    }
  }, []);

  const { recording, start, stop } = useRecorder((rec) => void transcribe(rec));

  const begin = useCallback(async () => {
    setNotice(null);
    setReview(null);
    const err = await start();
    if (!err) {
      setStatus('listening');
      return;
    }
    setStatus('idle');
    setNotice(err === 'denied' ? '마이크를 쓸 수 없어요. 글로 적어 주세요.' : '녹음을 시작하지 못했어요. 글로 적어 주세요.');
  }, [start]);

  const toggle = () => {
    if (recording) {
      stop();
      return;
    }
    if (status === 'thinking') return;
    if (!consented) {
      setAskConsent(true);
      return;
    }
    void begin();
  };

  if (!supported) {
    return (
      <>
        {label}
        {children}
        {help}
      </>
    );
  }

  const state: VoiceState = recording ? 'listening' : status === 'listening' ? 'idle' : status;

  return (
    <>
      <div className="flex items-end justify-between gap-2">
        {label}
        <VoiceStatus state={state} label={STATUS_LABEL[state]} />
      </div>
      <div className="mt-1 flex items-start gap-2">
        <div className="min-w-0 flex-1 [&>textarea]:mt-0">{children}</div>
        <MicButton size="sm" pressed={recording} onToggle={toggle} disabled={status === 'thinking'} />
      </div>
      {help}
      {review ? (
        <TranscriptReview
          key={review.key}
          text={review.text}
          mock={review.provider === 'mock'}
          masked={review.masked}
          onRetry={() => void begin()}
          onUse={(text) => {
            onUse(text);
            setReview(null);
          }}
        />
      ) : null}
      {notice ? (
        <Notice tone="warn" role="alert" className="mt-2">
          {notice}
        </Notice>
      ) : null}
      <p className="mt-1 text-label font-medium text-sub">말한 소리는 글로 바꾼 뒤 바로 지워요</p>
      <VoiceConsentSheet
        open={askConsent}
        onAgree={() => {
          grantVoiceConsent();
          setAskConsent(false);
          void begin();
        }}
        onClose={() => setAskConsent(false)}
      />
    </>
  );
}
