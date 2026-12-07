import { Mic } from 'lucide-react';
import { cx } from '../lib/cx';

export type MicButtonSize = 'lg' | 'sm';

export interface MicButtonProps {
  pressed: boolean;
  /** 탭으로 시작·멈춤(길게 누르기 없음) */
  onToggle: () => void;
  /** lg: 지름 64 · 아이콘 28 / sm: 지름 44 · 아이콘 20 */
  size?: MicButtonSize;
  disabled?: boolean;
  /** 기본: pressed ? '말하기 멈추기' : '말하기' */
  label?: string;
  className?: string;
}

const sizeClass: Record<MicButtonSize, string> = {
  lg: 'size-16',
  sm: 'size-11',
};

const iconSize: Record<MicButtonSize, number> = { lg: 28, sm: 20 };

/** 원형 마이크 버튼(명세 6-3). 듣는 중(pressed) 맥동 고리, 움직임 줄이기면 고리 없음. */
export function MicButton({ pressed, onToggle, size = 'lg', disabled = false, label, className }: MicButtonProps) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      aria-label={label ?? (pressed ? '말하기 멈추기' : '말하기')}
      disabled={disabled}
      onClick={onToggle}
      className={cx(
        'relative inline-flex shrink-0 items-center justify-center rounded-full',
        sizeClass[size],
        disabled ? 'cursor-not-allowed bg-line text-muted' : 'bg-primary text-surface hover:opacity-90 active:opacity-80',
        className,
      )}
    >
      {pressed && !disabled ? (
        <span aria-hidden="true" className="pointer-events-none absolute inset-0 rounded-full border-2 border-primary animate-voice-pulse" />
      ) : null}
      <Mic size={iconSize[size]} strokeWidth={1.8} aria-hidden="true" />
    </button>
  );
}
