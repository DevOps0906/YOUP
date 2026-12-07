import type { ReactNode } from 'react';
import { cx } from '../lib/cx';
import { formatNumber } from '../lib/format';
import { Tag } from './Tag';

export interface KpiTileProps {
  label: ReactNode;
  /** API 값 그대로. number면 천 단위 쉼표 */
  value: number | string;
  unit?: string;
  caption?: ReactNode;
  /** 실시간 배지 표시(예: realtime 이벤트 후 5초) */
  live?: boolean;
  liveLabel?: string;
  className?: string;
}

/** 콘솔 KPI 칸. 라벨 13.5 / 숫자 32 / 설명 12.5. */
export function KpiTile({ label, value, unit, caption, live = false, liveLabel = '실시간', className }: KpiTileProps) {
  return (
    <div className={cx('rounded-card border border-line bg-surface px-5 py-4.5', className)}>
      <div className="flex items-center justify-between gap-2">
        <p className="text-table font-bold text-sub">{label}</p>
        {live ? (
          <Tag tone="blue" aria-live="polite">
            {liveLabel}
          </Tag>
        ) : null}
      </div>
      <p className="mt-2 whitespace-nowrap text-kpi font-extrabold text-ink tabular-nums">
        {formatNumber(value)}
        {unit ? <span className="ml-0.5 text-section">{unit}</span> : null}
      </p>
      {caption ? <p className="mt-1 text-caption font-medium text-muted">{caption}</p> : null}
    </div>
  );
}
