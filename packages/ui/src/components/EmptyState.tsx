import type { ReactNode } from 'react';
import { cx } from '../lib/cx';

export interface EmptyStateProps {
  /** 한 문장(예: '첫 기록은 QR 인증 후 생겨요') */
  title: ReactNode;
  description?: ReactNode;
  icon?: ReactNode;
  /** 다음 행동 버튼(<Button> 등) */
  action?: ReactNode;
  className?: string;
}

/** 빈 상태: 한 문장 + 다음 행동 버튼(명세 5장 공통). */
export function EmptyState({ title, description, icon, action, className }: EmptyStateProps) {
  return (
    <div className={cx('flex flex-col items-center px-5 py-10 text-center', className)}>
      {icon ? (
        <div className="mb-3 text-muted" aria-hidden="true">
          {icon}
        </div>
      ) : null}
      <p className="text-body font-bold text-ink">{title}</p>
      {description ? <p className="mt-1 text-caption font-medium text-sub">{description}</p> : null}
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}
