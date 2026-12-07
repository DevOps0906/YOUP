'use client';

import type { TravelCostResponse, TravelMode } from '@youp/core/contracts/journey';
import { Button, Card, EmptyState, KVList, KVRow, Notice, Skeleton, Spinner, Tag, TopBar, buttonClassName, formatNumber } from '@youp/ui';
import { ChevronRight } from 'lucide-react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { StageTag } from '@/components/EventCard';
import { ListenButton } from '@/components/ListenButton';
import { ApiErrorState } from '@/components/StatusViews';
import { journeyApi } from '@/lib/api-journey';
import { errorCode, errorText } from '@/lib/errors';
import { formatCost, formatDay, formatEventTime, formatPoints, kindLabels, todaySeoul } from '@/lib/format';
import { handleAuthError } from '@/lib/session';
import { joinSentences } from '@/lib/speechText';
import { useApi } from '@/lib/useApi';
import { useBack } from '@/lib/useBack';

const MODE_LABELS: Record<TravelMode, string> = {
  walk: '걸어서',
  bus: '버스',
  subway: '지하철',
  transfer: '대중교통(환승)',
  online: '온라인',
};

type Travel = NonNullable<TravelCostResponse['travel']>;

function moveText(t: Travel): string {
  const transfers = t.transfers > 0 ? ` · 환승 ${formatNumber(t.transfers)}번` : '';
  return `${MODE_LABELS[t.mode]} 약 ${formatNumber(t.minutes)}분${transfers}`;
}

function fareText(t: Travel): string {
  if (t.fareRoundTrip === 0) return t.climateCardApplied ? '0원 (기후동행카드)' : '0원';
  return `${formatNumber(t.fareRoundTrip)}원 (예상)`;
}

const UNAVAILABLE_TEXT: Record<NonNullable<TravelCostResponse['unavailableReason']>, { title: string; body: string }> = {
  online: { title: '온라인 활동이에요', body: '이동 없이 참여해서 교통비가 들지 않아요.' },
  no_neighborhood: { title: '동네를 정하면 계산해 드려요', body: '내 동네가 정해지지 않아 이동 시간과 교통비를 아직 알 수 없어요.' },
  no_estimate: { title: '아직 경로를 계산하지 못했어요', body: '이 장소까지의 이동 시간과 교통비를 준비하고 있어요. 참가비와 포인트는 아래에서 확인해 주세요.' },
};

function costSpeech(d: TravelCostResponse): string {
  return joinSentences([
    d.event.title,
    d.travel ? `이동, ${moveText(d.travel)}` : UNAVAILABLE_TEXT[d.unavailableReason ?? 'no_estimate'].title,
    d.travel ? `왕복 교통비, ${fareText(d.travel)}` : '',
    `참가비, ${formatCost(d.event.costWon)}`,
    `참여하면 ${formatPoints(d.event.rewardPoints)}`,
    d.subsidyNotice ? '교통비 보전은 기관이 확정한 뒤 안내해요' : '',
  ]);
}

/** 이동 비용 · 신청 (시안 8). 금액은 서버가 경로 캐시와 요금표로 계산한 값만 보여 준다. */
export function TravelCostScreen() {
  const params = useSearchParams();
  const id = params.get('id');
  const back = useBack(id ? `/event?id=${encodeURIComponent(id)}` : '/explore');
  const { data, error, loading, reload } = useApi(id ? () => journeyApi.travelCost(id) : null, [id]);

  return (
    <div className="pb-24">
      <main className="px-5">
        <TopBar title="이동 비용" onBack={back} />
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
          </div>
        ) : error || !data ? (
          <ApiErrorState error={error} onRetry={reload} />
        ) : (
          <TravelCostBody data={data} />
        )}
      </main>
      {data && id ? <StickyAction data={data} eventId={id} /> : null}
    </div>
  );
}

function TravelCostBody({ data }: { data: TravelCostResponse }) {
  const { event, travel, unavailableReason } = data;
  const place = event.venueName ?? (event.onlineUrl ? '온라인' : '장소 미정');
  const unavailable = unavailableReason ? UNAVAILABLE_TEXT[unavailableReason] : null;

  return (
    <>
      <div className="mt-3 flex flex-wrap gap-1.5">
        <StageTag stage={event.stage} />
        <Tag tone="neutral">{kindLabels[event.kind] ?? event.kind}</Tag>
        <Tag tone={event.requiresApplication ? 'warn' : 'mint'}>{event.requiresApplication ? '신청 필요' : '바로 참여'}</Tag>
      </div>
      <h2 className="mt-2 text-title font-extrabold text-ink">{event.title}</h2>
      <p className="mt-1 text-label font-medium text-sub">
        {formatEventTime(event.startsAt, event.endsAt, event.isOngoing)} · {place}
      </p>
      <ListenButton label="비용 듣기" className="mt-3" text={() => costSpeech(data)} />

      <Card as="section" aria-labelledby="cost-title" className="mt-4">
        <h3 id="cost-title" className="text-card-title font-extrabold text-ink">
          한 번에 보기
        </h3>
        <KVList className="mt-2">
          <KVRow label="이동" value={travel ? moveText(travel) : unavailable?.title ?? '—'} />
          <KVRow label="왕복 교통비" value={travel ? fareText(travel) : '—'} nowrap />
          <KVRow label="참가비" value={formatCost(event.costWon)} nowrap />
          <KVRow label="받는 포인트" value={formatPoints(event.rewardPoints)} nowrap />
        </KVList>
      </Card>

      {unavailable ? (
        <Notice title={unavailable.title} className="mt-3">
          {unavailable.body}
        </Notice>
      ) : null}

      {travel?.climateCardApplied ? (
        <Notice tone="mint" title="기후동행카드" className="mt-3">
          카드가 있어서 대중교통 왕복 {formatNumber(travel.fareRoundTripRegular)}원이 0원으로 계산됐어요.
        </Notice>
      ) : null}

      {data.subsidyNotice ? (
        <Notice tone="mint" title="교통비 보전" className="mt-3">
          2단계부터 교통비 일부를 포인트로 돌려드릴 예정이에요. 교통비 보전은 기관 확정 후 안내해요.
        </Notice>
      ) : null}

      <Link
        href="/explore"
        className="mt-3 flex min-h-11 items-center gap-2 rounded-card border border-dashed border-line bg-surface px-4 py-3.5"
      >
        <span className="flex-1 text-body font-bold text-ink">더 가까운 활동도 둘러보기</span>
        <ChevronRight size={20} strokeWidth={1.8} aria-hidden="true" className="text-muted" />
      </Link>

      <Link
        href={`/event?id=${encodeURIComponent(event.id)}`}
        className="mt-2 flex min-h-11 items-center gap-2 rounded-card border border-line bg-surface px-4 py-3.5"
      >
        <span className="flex-1 text-body font-bold text-ink">현장 미리보기 다시 보기</span>
        <ChevronRight size={20} strokeWidth={1.8} aria-hidden="true" className="text-muted" />
      </Link>

      <p className="mt-4 text-caption font-medium text-sub">
        {travel
          ? `교통비는 동네 중심에서 장소까지 미리 계산해 둔 예상값이에요(${formatDay(todaySeoul(new Date(travel.computedAt)))} 계산${
              travel.baseFareOneWay !== null && travel.baseFareOneWay > 0 ? ` · 편도 기본요금 ${formatNumber(travel.baseFareOneWay)}원` : ''
            }). 실제 요금은 경로에 따라 달라질 수 있어요.`
          : '참가비와 포인트는 기관이 올린 원문 값 그대로예요.'}
      </p>
    </>
  );
}

function StickyAction({ data, eventId }: { data: TravelCostResponse; eventId: string }) {
  const router = useRouter();
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const appliedHref = `/event/applied?id=${encodeURIComponent(eventId)}`;
  const applied = data.application?.status === 'applied';

  const apply = async () => {
    if (sending) return;
    setSending(true);
    setError(null);
    try {
      await journeyApi.apply(eventId);
      router.push(appliedHref);
    } catch (err) {
      if (handleAuthError(err)) return;
      if (errorCode(err) === 'ALREADY_APPLIED') {
        router.push(appliedHref);
        return;
      }
      setError(errorText(err));
      setSending(false);
    }
  };

  return (
    <div className="fixed inset-x-0 bottom-0 z-10 border-t border-line bg-surface">
      <div className="mx-auto max-w-app px-5 py-3">
        {error ? (
          <p role="alert" className="mb-2 text-label font-medium text-danger">
            {error}
          </p>
        ) : null}
        {!data.event.requiresApplication ? (
          <Link href="/checkin" className={buttonClassName({ block: true })}>
            신청 없이 가요 · 인증하러 가기
          </Link>
        ) : applied ? (
          <Link href={appliedHref} className={buttonClassName({ block: true, variant: 'outline' })}>
            신청 내역 보기
          </Link>
        ) : (
          <Button block onClick={apply} disabled={sending}>
            {sending ? '신청하는 중…' : '신청하기'}
          </Button>
        )}
      </div>
    </div>
  );
}
