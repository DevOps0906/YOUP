import { cx } from '../lib/cx';

export interface SpinnerProps {
  /** 읽어 줄 문구 */
  label?: string;
  className?: string;
}

/** 불러오는 중 표시(role=status). */
export function Spinner({ label = '불러오는 중', className }: SpinnerProps) {
  return (
    <span role="status" className={cx('inline-flex items-center', className)}>
      <span
        aria-hidden="true"
        className="size-5 animate-spin rounded-full border-2 border-line border-t-primary motion-reduce:animate-none"
      />
      <span className="sr-only">{label}</span>
    </span>
  );
}
