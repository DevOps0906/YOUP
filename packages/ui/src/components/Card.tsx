import type { HTMLAttributes, ReactNode } from 'react';
import { cx } from '../lib/cx';

export type CardVariant = 'default' | 'emphasis' | 'dashed';
export type CardPadding = 'app' | 'console' | 'none';

export interface CardProps extends Omit<HTMLAttributes<HTMLElement>, 'className' | 'children'> {
  /** default: 1px line · emphasis: 2px 주요색 · dashed: 1px 점선(대안·토글) */
  variant?: CardVariant;
  /** app: 14×16 · console: 18×20 · none */
  padding?: CardPadding;
  as?: 'div' | 'section' | 'article' | 'li';
  className?: string;
  children?: ReactNode;
}

const variantClass: Record<CardVariant, string> = {
  default: 'border border-line',
  emphasis: 'border-2 border-primary',
  dashed: 'border border-dashed border-line',
};

const paddingClass: Record<CardPadding, string> = {
  app: 'px-4 py-3.5',
  console: 'px-5 py-4.5',
  none: '',
};

export function Card({ variant = 'default', padding = 'app', as: Element = 'div', className, children, ...rest }: CardProps) {
  return (
    <Element className={cx('rounded-card bg-surface', variantClass[variant], paddingClass[padding], className)} {...rest}>
      {children}
    </Element>
  );
}
