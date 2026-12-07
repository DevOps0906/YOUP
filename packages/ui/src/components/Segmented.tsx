'use client';

import type { ReactNode } from 'react';
import { cx } from '../lib/cx';

export interface SegmentedOption<T extends string> {
  value: T;
  label: ReactNode;
  disabled?: boolean;
}

export interface SegmentedProps<T extends string> {
  options: ReadonlyArray<SegmentedOption<T>>;
  value: T;
  onChange: (value: T) => void;
  /** 그룹 접근성 이름 */
  label: string;
  block?: boolean;
  className?: string;
}

/** 세그먼트 선택. 선택=남색 채움, 높이 40, 둥글기 10. */
export function Segmented<T extends string>({ options, value, onChange, label, block = false, className }: SegmentedProps<T>) {
  return (
    <div role="group" aria-label={label} className={cx(block ? 'flex' : 'inline-flex', 'gap-1', className)}>
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={selected}
            disabled={option.disabled}
            onClick={() => onChange(option.value)}
            className={cx(
              'inline-flex h-10 items-center justify-center whitespace-nowrap rounded-button-console border px-3.5 text-label font-bold',
              block && 'flex-1',
              selected ? 'border-navy bg-navy text-surface' : 'border-line bg-surface text-sub hover:bg-divider',
              option.disabled && 'cursor-not-allowed opacity-50',
            )}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
