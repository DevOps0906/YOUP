import { Info } from 'lucide-react';
import type { HTMLAttributes, ReactNode } from 'react';
import { cx } from '../lib/cx';

export type NoticeTone = 'mint' | 'warn' | 'neutral' | 'ai';

export interface NoticeProps extends Omit<HTMLAttributes<HTMLDivElement>, 'className' | 'children' | 'title'> {
  tone?: NoticeTone;
  title?: ReactNode;
  /** 앞 아이콘. 지정하지 않으면 ai 톤만 Info 아이콘 */
  icon?: ReactNode;
  className?: string;
  children?: ReactNode;
}

const toneClass: Record<NoticeTone, string> = {
  mint: 'bg-app-primary-soft text-ink',
  warn: 'bg-warn-soft text-warn',
  neutral: 'border border-line bg-bg-app text-sub',
  ai: 'bg-console-primary-soft text-ink',
};

const titleClass: Record<NoticeTone, string> = {
  mint: 'text-app-primary',
  warn: 'text-warn',
  neutral: 'text-ink',
  ai: 'text-console-primary',
};

/** 안내 상자. 둥글기 12, 13px. ai 톤은 'AI 제안' 표시. */
export function Notice({ tone = 'neutral', title, icon, className, children, ...rest }: NoticeProps) {
  const leading =
    icon ?? (tone === 'ai' ? <Info size={18} strokeWidth={1.8} aria-hidden="true" className="text-console-primary" /> : null);
  const heading = title ?? (tone === 'ai' ? 'AI 제안' : null);
  return (
    <div className={cx('flex gap-2 rounded-notice px-4 py-3 text-label', toneClass[tone], className)} {...rest}>
      {leading ? <span className="mt-0.5 shrink-0">{leading}</span> : null}
      <div className="min-w-0 flex-1">
        {heading ? <p className={cx('font-bold', titleClass[tone])}>{heading}</p> : null}
        {children ? <div className="font-medium">{children}</div> : null}
      </div>
    </div>
  );
}
