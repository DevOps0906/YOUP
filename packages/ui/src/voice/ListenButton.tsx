'use client';

import { Square, Volume2 } from 'lucide-react';
import { cx } from '../lib/cx';
import { useSpeech } from './useSpeech';
import type { UseSpeechOptions } from './useSpeech';

export interface ListenButtonProps extends UseSpeechOptions {
  /** 화면에 보이는 글 그대로. 함수면 누를 때 만든다 */
  text: string | (() => string);
  /** 대기 글자(기본 '듣기') */
  label?: string;
  /** md: 높이 44 · lg: 높이 56(키오스크) */
  size?: 'md' | 'lg';
  /** outline: 테두리 버튼 · text: 글자 버튼(좁은 자리) */
  variant?: 'outline' | 'text';
  className?: string;
}

const sizeClass = {
  md: 'h-11 px-4 text-body',
  lg: 'h-14 px-6 text-body-lg',
} as const;

const idleClass = {
  outline: 'border-line bg-surface text-ink hover:bg-divider',
  text: 'border-transparent bg-transparent text-primary hover:opacity-90',
} as const;

/**
 * 음성으로 듣기 버튼(UI 명세 6-2 · 6-3 ListenButton).
 * 대기: surface · line · ink · Volume2 · '듣기' / 읽는 중: primary-soft · primary · Square · '멈추기' + 옆 '읽는 중'(aria-live).
 * 지원하지 않는 브라우저이거나 enabled=false면 그리지 않는다.
 */
export function ListenButton({
  text,
  label = '듣기',
  size = 'md',
  variant = 'outline',
  className,
  rate,
  enabled,
  transform,
}: ListenButtonProps) {
  const { supported, enabled: on, speaking, speak, stop } = useSpeech({ rate, enabled, transform });
  if (!supported || !on) return null;

  const toggle = () => {
    if (speaking) stop();
    else speak(typeof text === 'function' ? text() : text);
  };
  const Icon = speaking ? Square : Volume2;

  return (
    <span className={cx('inline-flex items-center gap-2', className)}>
      <button
        type="button"
        aria-pressed={speaking}
        onClick={toggle}
        className={cx(
          'inline-flex min-w-11 items-center justify-center gap-2 whitespace-nowrap rounded-button-console border font-bold transition-opacity active:opacity-80',
          sizeClass[size],
          speaking ? 'border-primary-soft bg-primary-soft text-primary' : idleClass[variant],
        )}
      >
        <Icon size={18} strokeWidth={1.8} aria-hidden="true" />
        {speaking ? '멈추기' : label}
      </button>
      <span aria-live="polite" className="text-label font-bold text-primary">
        {speaking ? '읽는 중' : ''}
      </span>
    </span>
  );
}
