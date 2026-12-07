'use client';

import type { CouponIssue } from '@youp/core/contracts/rewards';
import { Button, EmptyState, KVList, KVRow, Notice, Skeleton, Tag, TopBar, buttonClassName, formatNumber } from '@youp/ui';
import type { TagTone } from '@youp/ui';
import { Check, Clock, Store } from 'lucide-react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { ApiErrorState } from '@/components/StatusViews';
import { rewardsApi } from '@/lib/api-rewards';
import { errorCode, errorText } from '@/lib/errors';
import { handleAuthError } from '@/lib/session';
import { useApi } from '@/lib/useApi';
import { formatDate } from './format';
import { PinSheet } from './PinSheet';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const statusTag: Record<CouponIssue['status'], { label: string; tone: TagTone }> = {
  active: { label: '사용 가능', tone: 'mint' },
  used: { label: '사용함', tone: 'neutral' },
  expired: { label: '기간 지남', tone: 'neutral' },
};

/** 쿠폰 패스 (/me/coupons/pass?id=). 사용 처리는 상점 직원이 PIN을 넣어야만 된다. */
export function CouponPassScreen() {
  const id = useSearchParams().get('id') ?? '';
  const valid = UUID_RE.test(id);
  const mine = useApi(valid ? () => rewardsApi.myCoupons() : null, [id]);
  const [sheet, setSheet] = useState(false);
  const [busy, setBusy] = useState(false);
  const [pinError, setPinError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  const coupon = mine.data?.items.find((c) => c.id.toLowerCase() === id.toLowerCase());

  const submit = async (pin: string) => {
    setBusy(true);
    setPinError(null);
    try {
      await rewardsApi.useCoupon(id, { pin });
      setSheet(false);
      setDone(true);
      mine.reload();
    } catch (err) {
      if (handleAuthError(err)) return;
      const code = errorCode(err);
      if (code === 'COUPON_UNAVAILABLE' || code === 'NOT_FOUND') {
        setSheet(false);
        mine.reload();
      }
      setPinError(errorText(err));
    } finally {
      setBusy(false);
    }
  };

  const notFound = (
    <EmptyState
      title="쿠폰을 찾지 못했어요"
      description="쿠폰 교환 화면에서 다시 골라 주세요."
      action={
        <Link href="/me/coupons" className={buttonClassName({})}>
          쿠폰 교환으로
        </Link>
      }
    />
  );

  return (
    <main className="px-5 pb-8">
      <TopBar title="쿠폰 패스" backHref="/me/coupons" backLabel="쿠폰 교환으로" />
      {!valid ? (
        notFound
      ) : mine.loading && !mine.data ? (
        <div aria-busy="true" className="mt-3 flex flex-col gap-3">
          <Skeleton shape="card" className="h-48" />
          <Skeleton shape="card" className="h-32" />
        </div>
      ) : mine.error && !mine.data ? (
        <div className="mt-3">
          <ApiErrorState error={mine.error} onRetry={mine.reload} />
        </div>
      ) : !coupon ? (
        notFound
      ) : (
        <>
          <section aria-labelledby="ticket-title" className="mt-3 rounded-hero bg-navy px-5 py-5 text-surface">
            <div className="flex items-center justify-between gap-2">
              <p className="flex items-center gap-1.5 text-label font-bold text-navy-sub">
                <Store size={16} strokeWidth={1.8} aria-hidden="true" />
                {coupon.partnerName}
              </p>
              <Tag tone={statusTag[coupon.status].tone}>{statusTag[coupon.status].label}</Tag>
            </div>
            <h2 id="ticket-title" className="mt-2 text-title font-extrabold">
              {coupon.title}
            </h2>
            <div className="mt-4 rounded-card bg-surface px-4 py-4 text-center text-ink">
              <p className="text-caption font-bold text-sub">쿠폰 번호</p>
              <p className="mt-1 tabular-nums text-display font-extrabold tracking-title whitespace-nowrap" aria-label={`쿠폰 번호 ${coupon.code.split('').join(' ')}`}>
                {coupon.code}
              </p>
            </div>
          </section>

          <KVList className="mt-4">
            <KVRow label="할인" value={`${formatNumber(coupon.discountWon)}원`} nowrap />
            <KVRow label="사용 기한" value={`${formatDate(coupon.expiresAt)}까지`} nowrap />
            <KVRow label="교환" value={`${formatDate(coupon.issuedAt)} · ${formatNumber(coupon.costPoints)}P`} nowrap />
            {coupon.partnerAddress ? <KVRow label="상점" value={coupon.partnerAddress} /> : null}
          </KVList>

          <div className="mt-5" aria-live="polite">
            {coupon.status === 'used' ? (
              <Notice tone="mint" title={done ? '사용 처리됐어요' : '사용한 쿠폰이에요'} icon={<Check size={18} strokeWidth={1.8} aria-hidden="true" />}>
                {coupon.usedAt ? `${formatDate(coupon.usedAt)}에 사용했어요. 다시 쓸 수 없어요.` : '다시 쓸 수 없어요.'}
              </Notice>
            ) : coupon.status === 'expired' ? (
              <Notice title="사용 기한이 지났어요" icon={<Clock size={18} strokeWidth={1.8} aria-hidden="true" />}>
                기한이 지난 쿠폰은 쓸 수 없어요.
              </Notice>
            ) : (
              <>
                <p className="mb-2 text-body font-medium text-sub">상점에서 이 화면을 보여 주세요. 직원이 상점 확인 번호를 넣으면 사용 처리돼요.</p>
                {pinError && !sheet ? (
                  <p role="alert" className="mb-2 text-label font-bold text-danger">
                    {pinError}
                  </p>
                ) : null}
                <Button
                  variant="navy"
                  block
                  onClick={() => {
                    setPinError(null);
                    setSheet(true);
                  }}
                >
                  상점에서 확인받기
                </Button>
              </>
            )}
            <Link href="/me/coupons" className={buttonClassName({ variant: 'outline', block: true, className: 'mt-3' })}>
              다른 쿠폰 보기
            </Link>
          </div>

          <PinSheet open={sheet} busy={busy} error={sheet ? pinError : null} onSubmit={(pin) => void submit(pin)} onClose={() => setSheet(false)} />
        </>
      )}
    </main>
  );
}
