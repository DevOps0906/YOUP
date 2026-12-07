import { cx } from '../lib/cx';

export interface ProgressBarProps {
  value: number;
  max?: number;
  /** 접근성 이름(예: 'MBTI 진행') */
  label: string;
  /** 읽어 줄 값 문구(예: '12문항 중 5번째') */
  valueText?: string;
  className?: string;
}

/** 높이 6, 둥글기 3, role=progressbar. */
export function ProgressBar({ value, max = 100, label, valueText, className }: ProgressBarProps) {
  const safeMax = max > 0 ? max : 1;
  const clamped = Math.min(Math.max(value, 0), safeMax);
  const percent = (clamped / safeMax) * 100;
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={safeMax}
      aria-valuenow={clamped}
      aria-valuetext={valueText}
      className={cx('h-1.5 w-full overflow-hidden rounded-full bg-divider', className)}
    >
      <div className="h-full rounded-full bg-primary transition-[width]" style={{ width: `${percent}%` }} />
    </div>
  );
}
