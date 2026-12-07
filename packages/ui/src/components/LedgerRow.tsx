import type { ReactNode } from 'react';
import { cx } from '../lib/cx';
import { formatNumber } from '../lib/format';

export interface LedgerRowProps {
  /** 표시용 날짜(예: '12.07') */
  date: string;
  title: ReactNode;
  description?: ReactNode;
  /** 원장 금액(DB 값 그대로). 양수 = 적립, 음수 = 차감 */
  amount: number;
  unit?: string;
  /** 적립 예정(확인 중) */
  pending?: boolean;
  pendingLabel?: string;
  as?: 'li' | 'div';
  className?: string;
}

/** 날짜 40px + 내용 + 금액. 적립=주요색 · 차감=ink · 예정=sub. */
export function LedgerRow({
  date,
  title,
  description,
  amount,
  unit = 'P',
  pending = false,
  pendingLabel = '예정',
  as: Element = 'li',
  className,
}: LedgerRowProps) {
  const sign = amount > 0 ? '+' : amount < 0 ? '−' : '';
  const tone = pending ? 'text-sub' : amount > 0 ? 'text-primary' : 'text-ink';
  return (
    <Element className={cx('flex items-start gap-3 border-t border-divider py-3', className)}>
      <span className="w-10 shrink-0 whitespace-nowrap pt-0.5 text-caption font-medium text-muted tabular-nums">{date}</span>
      <div className="min-w-0 flex-1">
        <p className="text-body font-bold text-ink">{title}</p>
        {description ? <p className="text-caption font-medium text-sub">{description}</p> : null}
      </div>
      <div className="shrink-0 text-right">
        <p className={cx('whitespace-nowrap text-body font-extrabold tabular-nums', tone)}>
          {sign}
          {formatNumber(Math.abs(amount))}
          {unit}
        </p>
        {pending ? <p className="whitespace-nowrap text-caption font-medium text-sub">{pendingLabel}</p> : null}
      </div>
    </Element>
  );
}
