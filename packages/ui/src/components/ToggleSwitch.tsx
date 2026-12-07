'use client';

import type { ButtonHTMLAttributes } from 'react';
import { cx } from '../lib/cx';

export interface ToggleSwitchProps
  extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'className' | 'children' | 'onChange' | 'role' | 'aria-checked'> {
  checked: boolean;
  onChange: (checked: boolean) => void;
  /** 접근성 이름. 보이는 <label>이 있으면 대신 aria-labelledby를 쓴다 */
  label?: string;
  className?: string;
}

/** 48×28 스위치(role=switch). 누르는 영역은 투명 확장으로 44 이상. */
export function ToggleSwitch({ checked, onChange, label, disabled, className, type = 'button', ...rest }: ToggleSwitchProps) {
  return (
    <button
      type={type}
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cx(
        "relative inline-flex h-7 w-12 shrink-0 items-center rounded-full p-0.5 transition-colors before:absolute before:-inset-2 before:content-['']",
        checked ? 'bg-primary' : 'bg-muted',
        disabled && 'cursor-not-allowed opacity-50',
        className,
      )}
      {...rest}
    >
      <span
        aria-hidden="true"
        className={cx('size-6 rounded-full bg-surface transition-transform', checked ? 'translate-x-5' : 'translate-x-0')}
      />
    </button>
  );
}
