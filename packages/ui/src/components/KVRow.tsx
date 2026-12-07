import type { ReactNode } from 'react';
import { cx } from '../lib/cx';

export interface KVListProps {
  className?: string;
  children: ReactNode;
}

/** KVRow를 감싸는 <dl>. */
export function KVList({ className, children }: KVListProps) {
  return <dl className={className}>{children}</dl>;
}

export interface KVRowProps {
  label: ReactNode;
  value: ReactNode;
  /** 숫자·시간처럼 줄바꿈하면 안 되는 값 */
  nowrap?: boolean;
  className?: string;
}

/** 라벨 76px 고정 + 값, 13px, 위 구분선. 반드시 KVList(<dl>) 안에 둔다. */
export function KVRow({ label, value, nowrap = false, className }: KVRowProps) {
  return (
    <div className={cx('flex gap-3 border-t border-divider py-3 text-label', className)}>
      <dt className="w-19 shrink-0 font-bold text-sub">{label}</dt>
      <dd className={cx('min-w-0 flex-1 font-medium text-ink', nowrap && 'whitespace-nowrap')}>{value}</dd>
    </div>
  );
}
