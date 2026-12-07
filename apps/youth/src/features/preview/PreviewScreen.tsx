'use client';

import type { EventPreviewResponse } from '@youp/core';
import { Card, EmptyState, KVList, KVRow, Notice, Skeleton, Spinner, Tag, TopBar, buttonClassName, formatNumber } from '@youp/ui';
import { Bus, ExternalLink, Footprints, Lock } from 'lucide-react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useId, useState } from 'react';
import { StageTag } from '@/components/EventCard';
import { ListenButton } from '@/components/ListenButton';
import { ApiErrorState } from '@/components/StatusViews';
import { api } from '@/lib/api';
import { formatCost, formatEventTime, formatPoints, kindLabels, travelModeLabels } from '@/lib/format';
import { joinSentences, eventTimeForSpeech } from '@/lib/speechText';
import { useApi } from '@/lib/useApi';
import { useBack } from '@/lib/useBack';

type Preview = NonNullable<EventPreviewResponse['preview']>;

/** 원문 값(일시·장소·비용·포인트·신청) 다음 AI 미리보기 4문항. 값은 바꾸지 않는다. */
function previewSpeech({ event, preview }: EventPreviewResponse): string {
  const place = event.venueName ?? (event.onlineUrl ? '온라인' : '장소 미정');
  return joinSentences([
    event.title,
    `일시, ${eventTimeForSpeech(event.startsAt, event.endsAt, event.isOngoing)}`,
    `장소, ${place}`,
    `비용, ${formatCost(event.costWon)}`,
    `참여하면 ${formatPoints(event.rewardPoints)}`,
    event.requiresApplication ? '미리 신청해야 해요' : '신청 없이 가면 돼요',
    ...(preview
      ? ['AI 미리보기예요', ...QUESTIONS.map((q) => `${q.label}, ${preview[q.key]}`)]
      : ['AI 미리보기는 준비 중이에요']),
  ]);
}

const QUESTIONS: ReadonlyArray<{ key: 'entry' | 'duration' | 'crowd' | 'talk'; label: string }> = [
  { key: 'entry', label: '들어갈 때' },
  { key: 'duration', label: '걸리는 시간' },
  { key: 'crowd', label: '사람 수' },
  { key: 'talk', label: '말할 일' },
];

/** 현장 미리보기. 원문 값은 그대로, AI 요약은 근거와 함께 따로 보여 준다. */
export function PreviewScreen() {
  const params = useSearchParams();
  const id = params.get('id');
  const back = useBack('/explore');
  const { data, error, loading, reload } = useApi(id ? () => api.preview(id) : null, [id]);

  return (
    <div className="pb-24">
      <main className="px-5">
        <TopBar title="현장 미리보기" onBack={back} />
        {!id ? (
          <EmptyState
            title="행사를 찾지 못했어요"
            action={
              <Link href="/explore" className={buttonClassName({})}>
                활동 둘러보기
              </Link>
            }
          />
        ) : loading ? (
          <div aria-busy="true" className="mt-3 flex flex-col gap-3">
            <Spinner />
            <Skeleton className="h-7 w-3/4" />
            <Skeleton shape="card" className="h-48" />
            <Skeleton shape="card" />
          </div>
        ) : error || !data ? (
          <ApiErrorState error={error} onRetry={reload} />
        ) : (
          <PreviewBody data={data} />
        )}
      </main>
      <div className="fixed inset-x-0 bottom-0 z-10 border-t border-line bg-surface">
        <div className="mx-auto flex max-w-app gap-2 px-5 py-3">
          {id ? (
            <Link href={`/event/cost?id=${encodeURIComponent(id)}`} className={buttonClassName({ variant: 'outline', className: 'flex-1' })}>
              가는 길 · 신청
            </Link>
          ) : null}
          <Link href="/checkin" className={buttonClassName({ className: 'flex-1' })}>
            인증하러 가기
          </Link>
        </div>
      </div>
    </div>
  );
}

function PreviewBody({ data }: { data: EventPreviewResponse }) {
  const { event, preview, travel } = data;
  const place = event.venueName ?? (event.onlineUrl ? '온라인' : '장소 미정');
  return (
    <>
      <div className="mt-3 flex flex-wrap gap-1.5">
        <StageTag stage={event.stage} />
        <Tag tone="neutral">{kindLabels[event.kind] ?? event.kind}</Tag>
        <Tag tone={event.requiresApplication ? 'warn' : 'mint'}>{event.requiresApplication ? '신청 필요' : '바로 참여'}</Tag>
      </div>
      <h2 className="mt-2 text-title font-extrabold text-ink">{event.title}</h2>
      <ListenButton label="미리보기 듣기" className="mt-3" text={() => previewSpeech(data)} />

      <Card as="section" aria-labelledby="raw-title" className="mt-4">
        <div className="flex items-center justify-between gap-2">
          <h3 id="raw-title" className="text-card-title font-extrabold text-ink">
            원문 그대로
          </h3>
          <span className="inline-flex items-center gap-1 text-caption font-medium text-muted">
            <Lock size={14} strokeWidth={1.8} aria-hidden="true" />
            수정 불가
          </span>
        </div>
        <p className="mt-0.5 text-caption font-medium text-sub">기관이 올린 값을 바꾸지 않고 보여 드려요.</p>
        <KVList className="mt-2">
          <KVRow label="일시" value={formatEventTime(event.startsAt, event.endsAt, event.isOngoing)} />
          <KVRow label="장소" value={place} />
          {event.address ? <KVRow label="주소" value={event.address} /> : null}
          <KVRow label="비용" value={formatCost(event.costWon)} nowrap />
          <KVRow label="포인트" value={formatPoints(event.rewardPoints)} nowrap />
          <KVRow label="신청" value={event.requiresApplication ? '미리 신청해야 해요' : '신청 없이 가면 돼요'} />
          {event.onlineUrl ? (
            <KVRow
              label="링크"
              value={
                <a href={event.onlineUrl} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center gap-1 font-bold text-primary underline">
                  참여 링크 열기
                  <ExternalLink size={14} strokeWidth={1.8} aria-hidden="true" />
                </a>
              }
            />
          ) : null}
        </KVList>
      </Card>

      {travel ? (
        <Card as="section" aria-labelledby="travel-title" className="mt-3">
          <h3 id="travel-title" className="flex items-center gap-1.5 text-card-title font-extrabold text-ink">
            {travel.mode === 'walk' ? (
              <Footprints size={18} strokeWidth={1.8} aria-hidden="true" />
            ) : (
              <Bus size={18} strokeWidth={1.8} aria-hidden="true" />
            )}
            가는 길
          </h3>
          <KVList className="mt-2">
            <KVRow label="이동" value={travelModeLabels[travel.mode] ?? travel.mode} />
            <KVRow label="소요 시간" value={`약 ${formatNumber(travel.minutes)}분`} nowrap />
            <KVRow label="왕복 요금" value={`${formatNumber(travel.fareRoundTrip)}원`} nowrap />
          </KVList>
        </Card>
      ) : null}

      <section aria-labelledby="ai-title" className="mt-6">
        <h3 id="ai-title" className="text-section font-extrabold text-ink">
          가기 전에 궁금한 4가지
        </h3>
        {preview ? (
          <>
            <Notice tone="ai" title="AI 요약" className="mt-2">
              원문을 바탕으로 정리했어요. 문장마다 근거를 눌러 원문을 확인할 수 있어요.
            </Notice>
            <ul className="mt-3 flex flex-col gap-3">
              {QUESTIONS.map((q) => (
                <PreviewItem key={q.key} label={q.label} text={preview[q.key]} evidence={preview.evidence[q.key]} />
              ))}
            </ul>
          </>
        ) : (
          <Notice title="미리보기 준비 중" className="mt-2">
            현장 모습을 정리하고 있어요. 위의 원문 정보를 먼저 확인해 주세요.
          </Notice>
        )}
      </section>
    </>
  );
}

function PreviewItem({ label, text, evidence }: { label: string; text: string; evidence: Preview['evidence'][string] | undefined }) {
  const [open, setOpen] = useState(false);
  const panelId = useId();
  return (
    <Card as="li">
      <p className="text-label font-bold text-sub">{label}</p>
      <p className="mt-0.5 text-body font-medium text-ink">{text}</p>
      {evidence ? (
        <>
          <button
            type="button"
            aria-expanded={open}
            aria-controls={panelId}
            onClick={() => setOpen((v) => !v)}
            className="mt-1 inline-flex min-h-11 items-center text-label font-bold text-primary"
          >
            {open ? '근거 닫기' : '근거 보기'}
          </button>
          <div id={panelId} hidden={!open}>
            <blockquote className="rounded-notice bg-bg-app px-4 py-3 text-label font-medium text-sub">“{evidence.quote}”</blockquote>
            {evidence.url ? (
              <a
                href={evidence.url}
                target="_blank"
                rel="noreferrer"
                className="mt-1 inline-flex min-h-11 items-center gap-1 text-label font-bold text-primary underline"
              >
                원문 출처 열기
                <ExternalLink size={14} strokeWidth={1.8} aria-hidden="true" />
              </a>
            ) : null}
          </div>
        </>
      ) : null}
    </Card>
  );
}
