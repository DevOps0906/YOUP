'use client';

import { stageLabels } from '@youp/core';
import { EmptyState, Segmented, TopBar } from '@youp/ui';
import type { SegmentedOption } from '@youp/ui';
import { useRouter, useSearchParams } from 'next/navigation';
import { EventCard } from '@/components/EventCard';
import { ApiErrorState, LoadingCards } from '@/components/StatusViews';
import { api } from '@/lib/api';
import { useApi } from '@/lib/useApi';

type StageFilter = 'all' | '0' | '1' | '2' | '3' | '4';

const OPTIONS: ReadonlyArray<SegmentedOption<StageFilter>> = [
  { value: 'all', label: '전체' },
  ...(['0', '1', '2', '3', '4'] as const).map((v) => ({ value: v, label: stageLabels[Number(v)] ?? `${v}단계` })),
];

function readStage(raw: string | null): StageFilter {
  return raw !== null && /^[0-4]$/.test(raw) ? (raw as StageFilter) : 'all';
}

/** 탐색 · 행사 목록. 단계 필터는 URL 쿼리(?stage=)로 유지한다. */
export function ExploreScreen() {
  const router = useRouter();
  const params = useSearchParams();
  const stage = readStage(params.get('stage'));
  const { data, error, loading, reload } = useApi(() => api.events(stage === 'all' ? undefined : Number(stage)), [stage]);

  const change = (next: StageFilter) => {
    router.replace(next === 'all' ? '/explore' : `/explore?stage=${next}`, { scroll: false });
  };

  return (
    <main className="px-5">
      <TopBar title="탐색" />
      <div className="-mx-5 mt-2 overflow-x-auto px-5">
        <Segmented label="단계" value={stage} onChange={change} options={OPTIONS} />
      </div>
      <div className="mt-4">
        {loading ? (
          <LoadingCards />
        ) : error || !data ? (
          <ApiErrorState error={error} onRetry={reload} />
        ) : data.items.length === 0 ? (
          <EmptyState
            title="이 단계에 열린 활동이 아직 없어요"
            description="다른 단계도 둘러봐요."
            action={
              stage !== 'all' ? (
                <button
                  type="button"
                  onClick={() => change('all')}
                  className="inline-flex min-h-11 items-center px-4 text-body font-bold text-primary"
                >
                  전체 보기
                </button>
              ) : undefined
            }
          />
        ) : (
          <ul className="flex flex-col gap-3">
            {data.items.map((event) => (
              <EventCard key={event.id} event={event} />
            ))}
          </ul>
        )}
      </div>
    </main>
  );
}
