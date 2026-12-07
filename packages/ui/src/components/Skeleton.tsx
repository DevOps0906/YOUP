import { cx } from '../lib/cx';

export type SkeletonShape = 'line' | 'card' | 'circle';

export interface SkeletonProps {
  /** line: 높이 16 글줄 · card: 높이 96 카드 · circle: 40 원 (className으로 크기 조정) */
  shape?: SkeletonShape;
  className?: string;
}

const shapeClass: Record<SkeletonShape, string> = {
  line: 'h-4 w-full rounded-tag',
  card: 'h-24 w-full rounded-card',
  circle: 'size-10 rounded-full',
};

/** 카드 모양 자리표시(장식). 감싸는 영역에 aria-busy 또는 <Spinner>로 상태를 알린다. */
export function Skeleton({ shape = 'line', className }: SkeletonProps) {
  return <div aria-hidden="true" className={cx('animate-pulse bg-divider motion-reduce:animate-none', shapeClass[shape], className)} />;
}
