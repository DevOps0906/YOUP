'use client';

import type { DiaryEntry, DiaryResponse } from '@youp/core/contracts/journey';
import { stageLabels } from '@youp/core';
import { Card, EmptyState, Notice, Skeleton, Spinner, Tag, TopBar, buttonClassName, cx, formatNumber } from '@youp/ui';
import { BookOpen, ChevronLeft, ChevronRight } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { StageTag } from '@/components/EventCard';
import { ApiErrorState } from '@/components/StatusViews';
import { journeyApi } from '@/lib/api-journey';
import { formatDay, kindLabels, shiftMonth, todaySeoul } from '@/lib/format';
import { useApi } from '@/lib/useApi';

const CHOICE_LABELS: Record<NonNullable<DiaryEntry['choice']>, string> = {
  good: '좋았어요',
  so_so: '그저 그랬어요',
  hard: '조금 힘들었어요',
};

const MONTH_BUTTON = 'inline-flex size-11 items-center justify-center rounded-button-app text-ink';

function stageName(stage: number): string {
  return stageLabels[stage] ?? `${stage}단계`;
}

function monthTitle(month: string): string {
  const [y = '', m = ''] = month.split('-');
  return `${y}년 ${Number(m)}월`;
}

/** 기록 · 문화 다이어리 (시안 16). 본인 인증·소감·단계 기록을 월별로. */
export function DiaryScreen() {
  const thisMonth = todaySeoul().slice(0, 7);
  const [month, setMonth] = useState(thisMonth);
  const { data, error, loading, reload } = useApi(() => journeyApi.diary(month), [month]);

  return (
    <main className="px-5">
      <TopBar title="기록" />
      {!data && loading ? (
        <div aria-busy="true" className="mt-3 flex flex-col gap-3">
          <Spinner />
          <Skeleton shape="card" className="h-32" />
          <Skeleton shape="card" />
        </div>
      ) : error && !data ? (
        <ApiErrorState error={error} onRetry={reload} />
      ) : data && data.stats.totalCheckins === 0 ? (
        <EmptyState
          icon={<BookOpen size={40} strokeWidth={1.8} />}
          title="첫 기록은 QR 인증 후 생겨요"
          action={
            <Link href="/checkin" className={buttonClassName({})}>
              QR 인증하러 가기
            </Link>
          }
        />
      ) : data ? (
        <DiaryBody
          data={data}
          busy={loading}
          onPrev={() => setMonth(shiftMonth(month, -1))}
          onNext={month < thisMonth ? () => setMonth(shiftMonth(month, 1)) : undefined}
        />
      ) : null}
    </main>
  );
}

function DiaryBody({ data, busy, onPrev, onNext }: { data: DiaryResponse; busy: boolean; onPrev: () => void; onNext?: () => void }) {
  return (
    <div aria-busy={busy}>
      <LadderBars counts={data.stageCounts} current={data.currentStage} />

      <ul aria-label="내 기록 요약" className="mt-3 grid grid-cols-3 gap-2">
        <StatTile label="모든 참여" value={data.stats.totalCheckins} unit="번" />
        <StatTile label="이번 달" value={data.stats.monthCheckins} unit="번" />
        <StatTile label="다녀온 곳" value={data.stats.venues} unit="곳" />
      </ul>

      <div className="mt-6 flex items-center justify-between gap-2">
        <button type="button" onClick={onPrev} aria-label="이전 달" className={MONTH_BUTTON}>
          <ChevronLeft size={22} strokeWidth={1.8} aria-hidden="true" />
        </button>
        <h2 className="text-section font-extrabold text-ink" aria-live="polite">
          {monthTitle(data.month)}
        </h2>
        {onNext ? (
          <button type="button" onClick={onNext} aria-label="다음 달" className={MONTH_BUTTON}>
            <ChevronRight size={22} strokeWidth={1.8} aria-hidden="true" />
          </button>
        ) : (
          <span className="size-11" aria-hidden="true" />
        )}
      </div>
      {busy ? <Spinner className="mt-1" /> : null}

      {data.stageChanges.length > 0 ? (
        <ul className="mt-2 flex flex-col gap-2">
          {data.stageChanges.map((c) => (
            <li key={`${c.date}-${c.fromStage}-${c.toStage}`}>
              <Notice>
                {formatDay(c.date)} · 추천을 {stageName(c.fromStage)}에서 {stageName(c.toStage)}로 가볍게 맞췄어요.
              </Notice>
            </li>
          ))}
        </ul>
      ) : null}

      {data.entries.length === 0 ? (
        <p className="mt-4 rounded-card border border-dashed border-line bg-surface px-4 py-6 text-center text-body font-medium text-sub">
          이 달에는 기록이 없어요.
        </p>
      ) : (
        <ul className="mt-3 flex flex-col gap-3">
          {data.entries.map((e) => (
            <DiaryCard key={e.checkinId} entry={e} />
          ))}
        </ul>
      )}

      <p className="mt-5 text-caption font-medium text-sub">
        기록은 나만 볼 수 있어요. 한 줄 소감은 이름 없이 다음 사람의 미리보기에 쓰일 수 있어요.
      </p>
    </div>
  );
}

function LadderBars({ counts, current }: { counts: DiaryResponse['stageCounts']; current: number }) {
  const max = Math.max(1, ...counts.map((c) => c.count));
  return (
    <Card as="section" aria-labelledby="ladder-title" className="mt-3">
      <div className="flex items-center justify-between gap-2">
        <h2 id="ladder-title" className="text-card-title font-extrabold text-ink">
          단계별 참여
        </h2>
        <span className="text-label font-bold text-primary">지금 {stageName(current)}</span>
      </div>
      <ul className="mt-3 grid grid-cols-5 items-end gap-2">
        {counts.map((c) => {
          const on = c.stage === current;
          return (
            <li key={c.stage} className="flex flex-col items-center gap-1">
              <span className="text-label font-bold tabular-nums text-ink">{formatNumber(c.count)}</span>
              <span className="flex h-16 w-full items-end overflow-hidden rounded-tag bg-divider" aria-hidden="true">
                <span
                  className={cx('block w-full rounded-tag', on ? 'bg-primary' : 'bg-chart-3')}
                  style={{ height: `${(c.count / max) * 100}%` }}
                />
              </span>
              <span className={cx('text-tag font-bold', on ? 'text-primary' : 'text-sub')}>
                {stageName(c.stage)}
                <span className="sr-only">{` 참여 ${c.count}번${on ? ', 지금 단계' : ''}`}</span>
              </span>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}

function StatTile({ label, value, unit }: { label: string; value: number; unit: string }) {
  return (
    <li className="rounded-card border border-line bg-surface px-3 py-3 text-center">
      <p className="text-caption font-bold text-sub">{label}</p>
      <p className="mt-0.5 whitespace-nowrap text-section font-extrabold tabular-nums text-ink">
        {formatNumber(value)}
        <span className="text-label font-bold text-sub">{unit}</span>
      </p>
    </li>
  );
}

function DiaryCard({ entry }: { entry: DiaryEntry }) {
  return (
    <Card as="li">
      <p className="text-label font-bold text-sub">{formatDay(entry.date)}</p>
      <div className="mt-1 flex flex-wrap gap-1.5">
        <StageTag stage={entry.stage} />
        <Tag tone="neutral">{kindLabels[entry.kind] ?? entry.kind}</Tag>
        {entry.choice ? <Tag tone="mint">{CHOICE_LABELS[entry.choice]}</Tag> : null}
      </div>
      <h3 className="mt-1.5 text-card-title font-extrabold text-ink">{entry.eventTitle}</h3>
      {entry.venueName ? <p className="text-label font-medium text-sub">{entry.venueName}</p> : null}
      {entry.comment ? (
        <blockquote className="mt-2 rounded-notice bg-bg-app px-4 py-3 text-body font-medium text-ink">“{entry.comment}”</blockquote>
      ) : null}
      {entry.aiSummary ? (
        <div className="mt-2">
          <p className="text-label font-medium text-sub">
            <span className="font-bold">AI 요약</span> · {entry.aiSummary}
          </p>
          {entry.aiTags.length > 0 ? (
            <div className="mt-1 flex flex-wrap gap-1.5">
              {entry.aiTags.map((t) => (
                <Tag key={t} tone="white">
                  #{t}
                </Tag>
              ))}
            </div>
          ) : null}
        </div>
      ) : null}
      {!entry.choice ? <p className="mt-2 text-label font-medium text-sub">어땠는지는 남기지 않았어요.</p> : null}
    </Card>
  );
}
