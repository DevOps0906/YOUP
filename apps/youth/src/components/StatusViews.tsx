'use client';

import { ErrorState, Skeleton, Spinner } from '@youp/ui';
import { errorText } from '@/lib/errors';

/** 불러오는 중: 카드 모양 자리표시 */
export function LoadingCards({ count = 3 }: { count?: number }) {
  return (
    <div aria-busy="true" className="flex flex-col gap-3">
      <Spinner />
      {Array.from({ length: count }, (_, i) => (
        <Skeleton key={i} shape="card" />
      ))}
    </div>
  );
}

/** 오류: ApiRequestError.code → 안내 문구 + 다시 시도 */
export function ApiErrorState({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  return <ErrorState description={errorText(error)} onRetry={onRetry} />;
}
