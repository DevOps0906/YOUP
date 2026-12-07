'use client';

import { Card, Notice, Segmented, ToggleSwitch, useSpeech } from '@youp/ui';
import type { SegmentedOption } from '@youp/ui';
import { useId } from 'react';
import { ListenButton } from '@/components/ListenButton';
import { setVoiceSettings, useVoiceSettings } from '@/lib/speech';
import type { VoiceRate } from '@/lib/speech';

const RATE_OPTIONS: ReadonlyArray<SegmentedOption<VoiceRate>> = [
  { value: 'slow', label: '천천히' },
  { value: 'normal', label: '보통' },
  { value: 'fast', label: '빠르게' },
];

const SAMPLE = '오늘의 할 일을 소리로 읽어 드려요. 오백 포인트 적립.';

/** 음성으로 듣기 설정(이 기기에만 저장). */
export function VoiceSettings() {
  const settings = useVoiceSettings();
  const { supported } = useSpeech();
  const titleId = useId();
  const toggleLabelId = useId();

  return (
    <Card as="section" aria-labelledby={titleId} className="mt-6">
      <h2 id={titleId} className="text-section font-extrabold text-ink">
        음성으로 듣기
      </h2>
      {!supported ? (
        <Notice className="mt-2">이 브라우저에서는 소리로 읽기를 쓸 수 없어요.</Notice>
      ) : (
        <>
          <p className="mt-0.5 text-caption font-medium text-sub">화면 글을 소리로 읽어 드려요. 버튼을 누를 때만 읽어요.</p>
          <div className="mt-3 flex min-h-11 items-center justify-between gap-3">
            <span id={toggleLabelId} className="text-body font-bold text-ink">
              듣기 켜기
            </span>
            <ToggleSwitch
              checked={settings.enabled}
              onChange={(enabled) => setVoiceSettings({ enabled })}
              aria-labelledby={toggleLabelId}
            />
          </div>
          {settings.enabled ? (
            <>
              <p className="mt-3 text-label font-bold text-sub">말 빠르기</p>
              <Segmented
                className="mt-1"
                block
                label="말 빠르기"
                value={settings.rate}
                onChange={(rate) => setVoiceSettings({ rate })}
                options={RATE_OPTIONS}
              />
              <ListenButton text={SAMPLE} label="미리 들어 보기" className="mt-3" />
            </>
          ) : null}
        </>
      )}
      <p className="mt-3 text-label font-medium text-sub">
        듣기는 이 기기 안에서만 읽어요. 소리를 서버로 보내거나 녹음하지 않아요.
      </p>
    </Card>
  );
}
