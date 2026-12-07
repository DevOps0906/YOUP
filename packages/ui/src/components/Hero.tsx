import type { ReactNode } from 'react';
import { cx } from '../lib/cx';
import { formatNumber } from '../lib/format';

export interface HeroProps {
  /** 위 보조 글자(예: '사용 가능 포인트') */
  label?: ReactNode;
  /** 큰 숫자. number면 천 단위 쉼표로 표시만 한다(계산 금지) */
  value?: number | string;
  /** 숫자 뒤 단위(예: 'P') */
  unit?: string;
  caption?: ReactNode;
  /** large: 40px / 기본 32px */
  large?: boolean;
  as?: 'section' | 'div';
  className?: string;
  children?: ReactNode;
}

/** 남색 강조 블록(잔액·결과·오늘 적립). */
export function Hero({ label, value, unit, caption, large = false, as: Element = 'section', className, children }: HeroProps) {
  return (
    <Element className={cx('rounded-hero bg-navy px-5 py-5 text-surface', className)}>
      {label ? <p className="text-label font-bold text-navy-sub">{label}</p> : null}
      {value !== undefined ? (
        <p className={cx('mt-1 whitespace-nowrap font-extrabold tabular-nums', large ? 'text-hero-lg' : 'text-hero')}>
          {formatNumber(value)}
          {unit ? <span className="ml-0.5">{unit}</span> : null}
        </p>
      ) : null}
      {caption ? <p className="mt-1 text-caption font-medium text-navy-sub">{caption}</p> : null}
      {children ? <div className="mt-3">{children}</div> : null}
    </Element>
  );
}
