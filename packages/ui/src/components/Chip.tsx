'use client';

import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { cx } from '../lib/cx';

export interface ChipProps
  extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'className' | 'children' | 'aria-pressed'> {
  /** 선택 상태 → aria-pressed */
  on: boolean;
  className?: string;
  children: ReactNode;
}

/** 토글 칩. 보이는 높이 40, 위아래 2px 투명 영역을 더해 누르는 영역 44. */
export function Chip({ on, className, children, type = 'button', disabled, ...rest }: ChipProps) {
  return (
    <button
      type={type}
      aria-pressed={on}
      disabled={disabled}
      className={cx(
        "relative inline-flex h-10 items-center justify-center gap-1.5 whitespace-nowrap rounded-pill px-4 text-chip font-bold before:absolute before:inset-x-0 before:-inset-y-0.5 before:content-['']",
        on ? 'border-[1.5px] border-primary bg-primary text-surface' : 'border-[1.5px] border-line bg-surface text-ink',
        disabled && 'cursor-not-allowed opacity-50',
        className,
      )}
      {...rest}
    >
      {children}
    </button>
  );
}
