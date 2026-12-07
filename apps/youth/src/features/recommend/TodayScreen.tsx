'use client';

import { EmptyState, TopBar, buttonClassName } from '@youp/ui';
import Link from 'next/link';
import { EventCard } from '@/components/EventCard';
import { ApiErrorState, LoadingCards } from '@/components/StatusViews';
import { api } from '@/lib/api';
import { formatDay } from '@/lib/format';
import { useApi } from '@/lib/useApi';
import { useBack } from '@/lib/useBack';

/** 오늘의 할 일 1~3개. source가 rules여도 화면은 같다. 1순위만 강조 테두리. */
export function TodayScreen() {
  const back = useBack('/');
  const { data, error, loading, reload } = useApi(() => api.recommend(), []);

  return (
    <main className="px-5">
      <TopBar title="오늘의 할 일" onBack={back} />
      {loading ? (
        <div className="mt-4">
          <LoadingCards />
        </div>
      ) : error || !data ? (
        <ApiErrorState error={error} onRetry={reload} />
      ) : data.items.length === 0 ? (
        <EmptyState
          title="오늘 추천할 활동을 준비하고 있어요"
          description="탐색에서 지금 열려 있는 활동을 둘러볼 수 있어요."
          action={
            <Link href="/explore" className={buttonClassName({})}>
              활동 둘러보기
            </Link>
          }
        />
      ) : (
        <>
          <p className="mt-3 text-label font-bold text-sub">
            {formatDay(data.date)} · 오늘 해 볼 만한 일 {data.items.length}개
          </p>
          <p className="mt-1 text-body font-medium text-ink">하나만 해도 충분해요. 끌리는 것부터 열어 보세요.</p>
          <ul className="mt-4 flex flex-col gap-3">
            {[...data.items]
              .sort((a, b) => a.rank - b.rank)
              .map((item, i) => (
                <EventCard key={item.event.id} event={item.event} reason={item.reason} emphasis={i === 0} />
              ))}
          </ul>
        </>
      )}
    </main>
  );
}
