'use client';

import { stageLabels } from '@youp/core';
import { Button, Calendar, Card, Hero, Skeleton, Spinner, TopBar } from '@youp/ui';
import type { CalendarMark } from '@youp/ui';
import { ChevronRight } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { ApiErrorState } from '@/components/StatusViews';
import { api } from '@/lib/api';
import { session } from '@/lib/session';
import { VoiceSettings } from './VoiceSettings';
import { formatDay, shiftMonth, todaySeoul } from '@/lib/format';
import { useApi } from '@/lib/useApi';

/** 내 정보 · 출석 캘린더. 날짜 선택은 로컬 상태, 월 이동 ‹ ›. */
export function MeScreen() {
  const router = useRouter();
  const today = todaySeoul();
  const thisMonth = today.slice(0, 7);
  const [month, setMonth] = useState(thisMonth);
  const [selected, setSelected] = useState(today);
  const me = useApi(() => api.me(), []);
  const days = useApi(() => api.attendanceMonth(month), [month]);

  const marks: CalendarMark[] = (days.data?.days ?? []).map((d) => ({ date: d.date, kind: 'attended' }));
  const picked = days.data?.days.find((d) => d.date === selected);

  const logout = () => {
    session.clear();
    router.replace('/signup');
  };

  const move = (delta: number) => {
    const next = shiftMonth(month, delta);
    setMonth(next);
    setSelected(next === thisMonth ? today : `${next}-01`);
  };

  return (
    <main className="px-5">
      <TopBar title="내 정보" />
      {me.loading ? (
        <div aria-busy="true" className="mt-3">
          <Skeleton shape="card" className="h-32" />
        </div>
      ) : me.error || !me.data ? (
        <ApiErrorState error={me.error} onRetry={me.reload} />
      ) : (
        <Hero
          className="mt-3"
          label={`${me.data.nickname}님 · 지금 ${stageLabels[me.data.currentStage] ?? `${me.data.currentStage}단계`}`}
          value={me.data.balance}
          unit="P"
          caption="사용 가능 포인트"
        />
      )}

      <section aria-labelledby="me-calendar-title" className="mt-6">
        <h2 id="me-calendar-title" className="text-section font-extrabold text-ink">
          출석 캘린더
        </h2>
        <Card className="mt-2">
          {!days.data && days.loading ? (
            <div aria-busy="true">
              <Spinner />
              <Skeleton shape="card" className="mt-2 h-72" />
            </div>
          ) : days.error && !days.data ? (
            <ApiErrorState error={days.error} onRetry={days.reload} />
          ) : (
            <div aria-busy={days.loading}>
              <Calendar
                month={month}
                marks={marks}
                today={today}
                selected={selected}
                onSelect={setSelected}
                onPrevMonth={() => move(-1)}
                onNextMonth={month < thisMonth ? () => move(1) : undefined}
              />
              {days.loading ? <Spinner className="mt-2" /> : null}
            </div>
          )}
        </Card>
        {days.data ? (
          <div className="mt-3" aria-live="polite">
            <p className="text-label font-bold text-sub">{formatDay(selected)}</p>
            <p className="mt-0.5 text-body font-medium text-ink">
              {picked ? (picked.eventTitle ? `${picked.eventTitle}에 참여했어요.` : '출석 도장을 찍었어요.') : '이 날은 기록이 없어요.'}
            </p>
          </div>
        ) : null}
      </section>

      <Link
        href="/me/points"
        className="mt-6 flex min-h-11 items-center gap-3 rounded-card bg-primary-soft px-4 py-3.5"
      >
        <span className="flex-1 text-body font-bold text-ink">포인트 · 원장 내역</span>
        <ChevronRight size={20} strokeWidth={1.8} aria-hidden="true" className="text-primary" />
      </Link>

      <VoiceSettings />

      <Button variant="outline" block className="mt-8" onClick={logout}>
        로그아웃
      </Button>
    </main>
  );
}
