'use client';

import { ListenButton as UiListenButton } from '@youp/ui';
import type { ListenButtonProps as UiListenButtonProps } from '@youp/ui';
import { VOICE_RATES, useVoiceSettings } from '@/lib/speech';
import { speechTransform } from '@/lib/speechTransform';

export type ListenButtonProps = Omit<UiListenButtonProps, 'enabled' | 'rate' | 'transform'>;

/** @youp/ui ListenButton에 청년 앱 음성 설정(켜기·빠르기)과 toSpeechText 변환을 넘기는 감싸개. */
export function ListenButton(props: ListenButtonProps) {
  const { enabled, rate } = useVoiceSettings();
  return <UiListenButton {...props} enabled={enabled} rate={VOICE_RATES[rate]} transform={speechTransform} />;
}
