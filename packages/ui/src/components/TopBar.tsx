'use client';

import { ChevronLeft } from 'lucide-react';
import type { ReactNode } from 'react';
import { cx } from '../lib/cx';

export interface TopBarProps {
  title?: ReactNode;
  /** 뒤로 버튼 클릭 처리. backHref보다 우선 */
  onBack?: () => void;
  /** 뒤로 링크(정적 경로) */
  backHref?: string;
  /** 뒤로 버튼 접근성 이름 */
  backLabel?: string;
  /** 오른쪽 동작 영역(아이콘 버튼이면 aria-label 필수) */
  right?: ReactNode;
  titleAs?: 'h1' | 'h2' | 'div';
  className?: string;
}

const backClass =
  'inline-flex size-11 shrink-0 items-center justify-center rounded-button-app text-ink hover:bg-divider';

/** 높이 44. 뒤로 · 제목 · 오른쪽 동작. */
export function TopBar({
  title,
  onBack,
  backHref,
  backLabel = '뒤로',
  right,
  titleAs: TitleTag = 'h1',
  className,
}: TopBarProps) {
  const icon = <ChevronLeft size={24} strokeWidth={1.8} aria-hidden="true" />;
  let back: ReactNode = null;
  if (onBack) {
    back = (
      <button type="button" aria-label={backLabel} onClick={onBack} className={backClass}>
        {icon}
      </button>
    );
  } else if (backHref) {
    back = (
      <a href={backHref} aria-label={backLabel} className={backClass}>
        {icon}
      </a>
    );
  }

  return (
    <header className={cx('flex h-11 items-center gap-1', className)}>
      {back ?? <span className="w-1 shrink-0" aria-hidden="true" />}
      <TitleTag className="min-w-0 flex-1 truncate text-section font-extrabold text-ink">{title}</TitleTag>
      {right ? <div className="flex shrink-0 items-center">{right}</div> : null}
    </header>
  );
}
