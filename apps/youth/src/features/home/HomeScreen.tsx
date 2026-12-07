'use client';

import { stageLabels } from '@youp/core';
import { Card, Notice, Skeleton, buttonClassName, formatNumber } from '@youp/ui';
import { Check, ChevronRight } from 'lucide-react';
import Link from 'next/link';
import { EventCard } from '@/components/EventCard';
import { ApiErrorState, LoadingCards } from '@/components/StatusViews';
import { api } from '@/lib/api';
import { surveyApi } from '@/lib/api-survey';
import { useApi } from '@/lib/useApi';
import { HomePrefs } from './HomePrefs';
import { MbtiBanner } from './MbtiBanner';
import { SurveyLinks } from './SurveyLinks';

/**
 * 첫 화면. 오늘 인증 여부(checkedInToday)로 참여 전/후 상태만 바뀐다.
 * 참여 전: 관심·오늘의 방식·MBTI 배너(끝냈으면 숨김). 참여 후: 잔액 링크, 배너 없음.
 */
export function HomeScreen() {
  const me = useApi(() => api.me(), []);
  const rec = useApi(() => api.recommend(), []);
  const prefs = useApi(() => surveyApi.profile(), []);

  return (
    <main className="px-5 pt-6">
      {me.loading ? (
        <div aria-busy="true" className="flex flex-col gap-2">
          <Skeleton className="h-7 w-3/4" />
          <Skeleton className="w-1/2" />
        </div>
      ) : me.error || !me.data ? (
        <ApiErrorState error={me.error} onRetry={me.reload} />
      ) : me.data.checkedInToday ? (
        <section aria-labelledby="home-title">
          <p className="flex items-center gap-1 text-label font-bold text-primary">
            <Check size={16} strokeWidth={1.8} aria-hidden="true" />
            오늘 한 번 참여했어요
          </p>
          <h1 id="home-title" className="mt-1 text-display font-extrabold text-ink">
            더 해도, 쉬어도 괜찮아요.
          </h1>
          <Link href="/me/points" className="mt-4 block rounded-card">
            <Card className="flex items-center gap-3">
              <span className="flex-1 text-label font-bold text-sub">내 포인트</span>
              <span className="whitespace-nowrap text-section font-extrabold text-ink tabular-nums">
                {formatNumber(me.data.balance)}P
              </span>
              <ChevronRight size={20} strokeWidth={1.8} aria-hidden="true" className="text-muted" />
            </Card>
          </Link>
          {!me.data.attendedToday ? (
            <Link href="/checkin/attendance" className={buttonClassName({ variant: 'outline', block: true, className: 'mt-3' })}>
              오늘 출석 도장 찍기
            </Link>
          ) : null}
        </section>
      ) : (
        <section aria-labelledby="home-title">
          <p className="text-label font-bold text-sub">
            {me.data.nickname}님 · 지금 {stageLabels[me.data.currentStage] ?? `${me.data.currentStage}단계`}
          </p>
          <h1 id="home-title" className="mt-1 text-display font-extrabold text-ink">
            오늘은 어떻게 즐기고 싶나요?
          </h1>
          <p className="mt-1 text-body font-medium text-sub">부담 없는 것부터 하나만 골라 봐요.</p>
          {prefs.loading ? (
            <div aria-busy="true" className="mt-6 flex flex-col gap-3">
              <Skeleton className="h-10 w-full" />
              <Skeleton shape="card" />
            </div>
          ) : prefs.data ? (
            <>
              <HomePrefs initial={prefs.data} />
              {!prefs.data.surveys.mbti ? <MbtiBanner /> : null}
              <SurveyLinks surveys={prefs.data.surveys} />
            </>
          ) : (
            <Link href="/today" className={buttonClassName({ block: true, className: 'mt-5' })}>
              첫걸음 추천 받기
            </Link>
          )}
        </section>
      )}

      <section aria-labelledby="today-title" className="mt-8">
        <div className="flex items-center justify-between">
          <h2 id="today-title" className="text-section font-extrabold text-ink">
            오늘의 할 일
          </h2>
          <Link href="/today" className="inline-flex min-h-11 items-center gap-0.5 text-label font-bold text-primary">
            모두 보기
            <ChevronRight size={16} strokeWidth={1.8} aria-hidden="true" />
          </Link>
        </div>
        <div className="mt-2">
          {rec.loading ? (
            <LoadingCards count={2} />
          ) : rec.error || !rec.data ? (
            <ApiErrorState error={rec.error} onRetry={rec.reload} />
          ) : rec.data.items.length === 0 ? (
            <Notice title="오늘 추천을 준비하고 있어요">탐색에서 마음에 드는 활동을 먼저 둘러봐도 좋아요.</Notice>
          ) : (
            <ul className="flex flex-col gap-3">
              {[...rec.data.items]
                .sort((a, b) => a.rank - b.rank)
                .map((item, i) => (
                  <EventCard key={item.event.id} event={item.event} reason={item.reason} emphasis={i === 0} />
                ))}
            </ul>
          )}
        </div>
      </section>
    </main>
  );
}
