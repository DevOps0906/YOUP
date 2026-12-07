import type { HTMLAttributes, ReactNode } from 'react';
import { cx } from '../lib/cx';

export type TagTone = 'mint' | 'white' | 'warn' | 'navy' | 'blue' | 'danger' | 'neutral';

export interface TagProps extends Omit<HTMLAttributes<HTMLSpanElement>, 'className' | 'children'> {
  tone?: TagTone;
  className?: string;
  children: ReactNode;
}

const toneClass: Record<TagTone, string> = {
  mint: 'border-app-primary-soft bg-app-primary-soft text-app-primary',
  white: 'border-line bg-surface text-ink',
  warn: 'border-warn-soft bg-warn-soft text-warn',
  navy: 'border-navy bg-navy text-surface',
  blue: 'border-console-primary-soft bg-console-primary-soft text-console-primary',
  danger: 'border-danger-soft bg-danger-soft text-danger',
  neutral: 'border-divider bg-divider text-sub',
};

/** 12px 700, 여백 4×9, 둥글기 10. 1px 테두리는 모든 색에 공통(크기 일정). */
export function Tag({ tone = 'neutral', className, children, ...rest }: TagProps) {
  return (
    <span
      className={cx(
        'inline-flex items-center gap-1 whitespace-nowrap rounded-tag border px-2.25 py-1 text-tag font-bold',
        toneClass[tone],
        className,
      )}
      {...rest}
    >
      {children}
    </span>
  );
}
