'use client';

import type { ApplicationItem } from '@youp/core/contracts/journey';
import { Button, EmptyState, KVList, KVRow, Notice, Skeleton, Spinner, TopBar, buttonClassName } from '@youp/ui';
import { CalendarCheck, Check } from 'lucide-react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { ApiErrorState } from '@/components/StatusViews';
import { journeyApi } from '@/lib/api-journey';
import { errorCode, errorText } from '@/lib/errors';
import { formatCost, formatDay, formatEventTime, todaySeoul } from '@/lib/format';
import { handleAuthError } from '@/lib/session';
import { useApi } from '@/lib/useApi';
import { useBack } from '@/lib/useBack';
import { CancelSheet } from './CancelSheet';

/** 불이익 없이 취소할 수 있는 마지막 날(행사 전날) 문구 */
function freeCancelText(a: ApplicationItem): string | null {
  if (!a.freeCancelUntil) return null;
  const lastDay = todaySeoul(new Date(new Date(a.freeCancelUntil).getTime() - 1));
  return `${formatDay(lastDay)}까지 취소하면 불이익이 없어요.`;
}

/** 신청 완료 (시안 8-1). 취소는 확인 시트를 한 번 거친다. */
export function AppliedScreen() {
  const params = useSearchParams();
  const id = params.get('id');
  const back = useBack(id ? `/event/cost?id=${encodeURIComponent(id)}` : '/explore');
  const { data, error, loading, reload } = useApi(id ? () => journeyApi.applications() : null, [id]);
  const [cancelled, setCancelled] = useState<ApplicationItem | null>(null);
  const item = cancelled ?? data?.items.find((a) => a.eventId === id);

  return (
    <main className="px-5 pb-8">
      <TopBar title="신청" onBack={back} />
      {!id ? (
        <EmptyState
          title="신청 내역을 찾지 못했어요"
          action={
            <Link href="/explore" className={buttonClassName({})}>
              활동 둘러보기
            </Link>
          }
        />
      ) : loading ? (
        <div aria-busy="true" className="mt-3 flex flex-col gap-3">
          <Spinner />
          <Skeleton shape="card" className="h-48" />
        </div>
      ) : error || !data ? (
        <ApiErrorState error={error} onRetry={reload} />
      ) : !item ? (
        <EmptyState
          title="아직 신청하지 않은 활동이에요"
          action={
            <Link href={`/event/cost?id=${encodeURIComponent(id)}`} className={buttonClassName({})}>
              이동 비용 보고 신청하기
            </Link>
          }
        />
      ) : item.status === 'cancelled' ? (
        <CancelledBody item={item} />
      ) : (
        <AppliedBody item={item} onCancelled={setCancelled} />
      )}
    </main>
  );
}

function EventRows({ item }: { item: ApplicationItem }) {
  const { event } = item;
  const place = event.venueName ?? (event.onlineUrl ? '온라인' : '장소 미정');
  return (
    <KVList className="mt-5">
      <KVRow label="활동" value={event.title} />
      <KVRow label="일시" value={formatEventTime(event.startsAt, event.endsAt, event.isOngoing)} />
      <KVRow label="장소" value={event.address ? `${place} · ${event.address}` : place} />
      <KVRow label="참가비" value={formatCost(event.costWon)} nowrap />
    </KVList>
  );
}

function AppliedBody({ item, onCancelled }: { item: ApplicationItem; onCancelled: (a: ApplicationItem) => void }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const freeText = freeCancelText(item);

  const cancel = async () => {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const res = await journeyApi.cancelApplication(item.eventId);
      setOpen(false);
      onCancelled(res.application);
    } catch (err) {
      if (handleAuthError(err)) return;
      if (errorCode(err) === 'NOT_APPLIED') {
        setOpen(false);
        onCancelled({ ...item, status: 'cancelled' });
        return;
      }
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <div role="status" className="mt-4 flex flex-col items-center text-center">
        <span className="inline-flex size-12 items-center justify-center rounded-full bg-primary-soft text-primary">
          <Check size={24} strokeWidth={1.8} aria-hidden="true" />
        </span>
        <h2 className="mt-2 text-title font-extrabold text-ink">신청했어요</h2>
        <p className="mt-1 text-body font-medium text-sub">그날 편하게 다녀오세요.</p>
      </div>

      <EventRows item={item} />

      <Notice tone="mint" icon={<CalendarCheck size={18} strokeWidth={1.8} aria-hidden="true" />} className="mt-4">
        내 정보 캘린더에 점선으로 표시돼요. {freeText ?? '하루 전까지 취소하면 불이익이 없어요.'}
      </Notice>

      <Link href="/" className={buttonClassName({ block: true, className: 'mt-5' })}>
        홈으로
      </Link>
      <Button variant="text" block className="mt-2" onClick={() => setOpen(true)}>
        신청 취소
      </Button>

      <CancelSheet
        open={open}
        busy={busy}
        freeCancelText={freeText}
        error={error}
        onConfirm={cancel}
        onClose={() => {
          setOpen(false);
          setError(null);
        }}
      />
    </>
  );
}

function CancelledBody({ item }: { item: ApplicationItem }) {
  return (
    <>
      <div role="status" className="mt-4 text-center">
        <h2 className="text-title font-extrabold text-ink">신청을 취소했어요</h2>
        <p className="mt-1 text-body font-medium text-sub">불이익은 없어요. 마음이 바뀌면 다시 신청할 수 있어요.</p>
      </div>
      <EventRows item={item} />
      <Link href={`/event/cost?id=${encodeURIComponent(item.eventId)}`} className={buttonClassName({ block: true, className: 'mt-5' })}>
        다시 보기
      </Link>
      <Link href="/explore" className={buttonClassName({ block: true, variant: 'text', className: 'mt-2' })}>
        다른 활동 둘러보기
      </Link>
    </>
  );
}
