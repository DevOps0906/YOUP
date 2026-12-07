'use client';

import type { NextStepResponse } from '@youp/core/contracts/journey';
import { stageLabels } from '@youp/core';
import { EmptyState, Notice, TopBar, buttonClassName } from '@youp/ui';
import { Footprints } from 'lucide-react';
import Link from 'next/link';
import { EventCard } from '@/components/EventCard';
import { ListenButton } from '@/components/ListenButton';
import { ApiErrorState, LoadingCards } from '@/components/StatusViews';
import { journeyApi } from '@/lib/api-journey';
import { joinSentences } from '@/lib/speechText';
import { useApi } from '@/lib/useApi';

function nextSpeech(d: NextStepResponse): string {
  return joinSentences([
    d.headline,
    d.message,
    ...d.items.map((i) => `${i.role === 'alt' ? '함께 보기' : '추천'}, ${i.event.title}. ${i.reason}`),
  ]);
}

/**
 * 다음 걸음 (시안 12). 사용자가 남긴 마지막 답 1개에 맞는 내용만 보여 준다(시안의 탭 없음).
 * ‘지금은 여기까지’는 압박 문구 없이 홈으로.
 */
export function NextStepScreen() {
  const { data, error, loading, reload } = useApi(() => journeyApi.nextStep(), []);

  return (
    <main className="px-5">
      <TopBar title="다음 걸음" backHref="/" backLabel="홈으로" />
      {loading ? (
        <div className="mt-3">
          <LoadingCards count={2} />
        </div>
      ) : error || !data ? (
        <ApiErrorState error={error} onRetry={reload} />
      ) : (
        <NextStepBody data={data} />
      )}
      <Link href="/" className={buttonClassName({ block: true, variant: 'outline', className: 'mt-6' })}>
        지금은 여기까지
      </Link>
    </main>
  );
}

function NextStepBody({ data }: { data: NextStepResponse }) {
  const main = data.items.filter((i) => i.role === 'main');
  const alt = data.items.filter((i) => i.role === 'alt');

  return (
    <>
      <header className="mt-3">
        {data.lastEvent ? <p className="text-label font-bold text-sub">{data.lastEvent.title} 다녀온 뒤</p> : null}
        <h2 className="mt-0.5 text-title font-extrabold text-ink">{data.headline}</h2>
        <p className="mt-1 text-body font-medium text-sub">{data.message}</p>
      </header>
      {data.items.length > 0 ? <ListenButton label="다음 걸음 듣기" className="mt-3" text={() => nextSpeech(data)} /> : null}

      {data.items.length === 0 ? (
        <EmptyState
          icon={<Footprints size={40} strokeWidth={1.8} />}
          title="지금 맞는 활동이 열려 있지 않아요"
          action={
            <Link href="/explore" className={buttonClassName({})}>
              활동 둘러보기
            </Link>
          }
        />
      ) : (
        <>
          {main.length > 0 ? (
            <section aria-label="추천 활동" className="mt-4">
              <ul className="flex flex-col gap-3">
                {main.map((i, idx) => (
                  <EventCard key={i.event.id} event={i.event} reason={`${i.reason} ${i.facts}`} emphasis={idx === 0} />
                ))}
              </ul>
            </section>
          ) : null}
          {alt.length > 0 ? (
            <section aria-labelledby="next-alt-title" className="mt-5">
              <h3 id="next-alt-title" className="text-card-title font-extrabold text-ink">
                한 칸 위도 함께 놓아 둘게요
              </h3>
              <ul className="mt-2 flex flex-col gap-3">
                {alt.map((i) => (
                  <EventCard key={i.event.id} event={i.event} reason={`${i.reason} ${i.facts}`} />
                ))}
              </ul>
            </section>
          ) : null}
        </>
      )}

      <Notice className="mt-5">
        추천은 지금 {stageLabels[data.currentStage] ?? `${data.currentStage}단계`} 기준이에요. 단계는 권하기만 하고, 고르는 건 언제나 내 몫이에요.
      </Notice>
    </>
  );
}
