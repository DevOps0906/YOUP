'use client';

import { EmptyState, TopBar, buttonClassName } from '@youp/ui';
import Link from 'next/link';
import type { RecommendResponse } from '@youp/core';
import { EventCard } from '@/components/EventCard';
import { ListenButton } from '@/components/ListenButton';
import { ApiErrorState, LoadingCards } from '@/components/StatusViews';
import { api } from '@/lib/api';
import { formatCost, formatDay, formatPoints } from '@/lib/format';
import { ORDINALS, joinSentences } from '@/lib/speechText';
import { useApi } from '@/lib/useApi';
import { useBack } from '@/lib/useBack';

function sortItems(data: RecommendResponse) {
  return [...data.items].sort((a, b) => a.rank - b.rank);
}

/** "첫 번째, {제목}. {이유}. {비용}. {포인트}." — 서버 값 그대로 문장만 조립 */
function todaySpeech(data: RecommendResponse): string {
  const items = sortItems(data);
  return joinSentences([
    `오늘의 할 일 ${items.length}개를 읽어 드려요`,
    ...items.flatMap((item, i) => [
      `${ORDINALS[i] ?? `${i + 1}번째`}, ${item.event.title}`,
      item.reason,
      formatCost(item.event.costWon),
      formatPoints(item.event.rewardPoints),
    ]),
  ]);
}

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
          <ListenButton label="오늘의 할 일 듣기" className="mt-3" text={() => todaySpeech(data)} />
          <ul className="mt-4 flex flex-col gap-3">
            {sortItems(data).map((item, i) => (
              <li key={item.event.id} className="list-none">
                <EventCard as="div" event={item.event} reason={item.reason} emphasis={i === 0} />
                <Link
                  href={`/today/why?id=${encodeURIComponent(item.event.id)}`}
                  className="mt-1 inline-flex min-h-11 items-center px-1 text-label font-bold text-primary"
                >
                  추천 이유 보기
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
    </main>
  );
}
