'use client';

import type { ReactNode } from 'react';
import { cx } from '../lib/cx';
import { Button } from './Button';
import type { ButtonSize } from './Button';

export interface ErrorStateProps {
  title?: ReactNode;
  description?: ReactNode;
  onRetry?: () => void;
  retryLabel?: string;
  size?: ButtonSize;
  className?: string;
}

/** 오류 상태: 문구 + 다시 시도 버튼(명세 5장 공통). */
export function ErrorState({
  title = '불러오지 못했어요.',
  description,
  onRetry,
  retryLabel = '다시 시도',
  size = 'app',
  className,
}: ErrorStateProps) {
  return (
    <div role="alert" className={cx('flex flex-col items-center px-5 py-10 text-center', className)}>
      <p className="text-body font-bold text-ink">{title}</p>
      {description ? <p className="mt-1 text-caption font-medium text-sub">{description}</p> : null}
      {onRetry ? (
        <Button variant="outline" size={size} onClick={onRetry} className="mt-4">
          {retryLabel}
        </Button>
      ) : null}
    </div>
  );
}
