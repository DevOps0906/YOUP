'use client';

import type { NearbyCouponsResponse } from '@youp/core/contracts/rewards';
import { Button, Card, EmptyState, Hero, Skeleton, Spinner, Tag, TopBar, buttonClassName, formatNumber } from '@youp/ui';
import { MapPin, Ticket } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { ApiErrorState } from '@/components/StatusViews';
import { rewardsApi } from '@/lib/api-rewards';
import { errorText } from '@/lib/errors';
import { handleAuthError } from '@/lib/session';
import { useApi } from '@/lib/useApi';
import { useBack } from '@/lib/useBack';
import { formatDate, formatDistance } from './format';

type Item = NearbyCouponsResponse['items'][number];

function ShopCard({
  item,
  emphasis,
  confirming,
  busy,
  error,
  onAsk,
  onCancel,
  onConfirm,
}: {
  item: Item;
  emphasis: boolean;
  confirming: boolean;
  busy: boolean;
  error: string | null;
  onAsk: () => void;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const lacking = item.shortfall > 0;
  const titleId = `coupon-${item.couponId}`;
  return (
    <Card as="li" variant={emphasis ? 'emphasis' : 'default'} aria-labelledby={titleId}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-label font-bold text-sub">{item.partner.name}</p>
          <h2 id={titleId} className="mt-0.5 text-card-title font-extrabold text-ink">
            {item.title}
          </h2>
        </div>
        <Tag tone="mint" className="shrink-0 whitespace-nowrap">
          {formatNumber(item.costPoints)}P
        </Tag>
      </div>
      <p className="mt-1 flex items-center gap-1 text-caption font-medium text-sub">
        <MapPin size={14} strokeWidth={1.8} aria-hidden="true" />
        {item.distanceM !== null ? `최근 참여한 곳에서 ${formatDistance(item.distanceM)}` : (item.partner.address ?? '동네 제휴 상점')}
        <span aria-hidden="true">·</span>
        <span className="whitespace-nowrap">{item.validDays}일 동안 사용</span>
      </p>

      {confirming ? (
        <div role="group" aria-label={`${item.title} 교환 확인`} className="mt-3">
          <p className="text-body font-medium text-ink">
            <span className="whitespace-nowrap font-bold">{formatNumber(item.costPoints)}P</span>를 써서 교환할까요? 교환한 포인트는 되돌릴 수 없어요.
          </p>
          <div className="mt-2 flex gap-2">
            <Button size="console" block onClick={onConfirm} disabled={busy}>
              {busy ? '교환하는 중…' : '교환하기'}
            </Button>
            <Button size="console" variant="outline" block onClick={onCancel} disabled={busy}>
              취소
            </Button>
          </div>
        </div>
      ) : (
        <div className="mt-3">
          <Button size="console" block variant={emphasis ? 'primary' : 'outline'} disabled={lacking} onClick={onAsk}>
            {formatNumber(item.costPoints)}P로 교환
          </Button>
          {lacking ? (
            <p className="mt-1 text-caption font-bold text-warn">
              <span className="whitespace-nowrap">{formatNumber(item.shortfall)}P</span>가 더 있으면 교환할 수 있어요.
            </p>
          ) : null}
        </div>
      )}
      {error ? (
        <p role="alert" className="mt-2 text-label font-bold text-danger">
          {error}
        </p>
      ) : null}
    </Card>
  );
}

/** 쿠폰 교환 (/me/coupons). 차감·번호 발급은 서버(redeem_coupon). 부족 포인트도 서버 값. */
export function CouponsScreen() {
  const back = useBack('/me/points');
  const router = useRouter();
  const nearby = useApi(() => rewardsApi.nearbyCoupons(), []);
  const mine = useApi(() => rewardsApi.myCoupons(), []);
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<{ id: string; text: string } | null>(null);
  // 화면에 들어올 때 한 번 만든 키 + 쿠폰 ID → 같은 쿠폰을 다시 눌러도(재시도·두 번 누름) 한 장만 발급
  const [attemptKey] = useState(() => crypto.randomUUID());

  const redeem = async (item: Item) => {
    setBusy(true);
    setFailure(null);
    try {
      const res = await rewardsApi.redeem({ couponId: item.couponId }, `${attemptKey}:${item.couponId}`);
      router.push(`/me/coupons/pass?id=${encodeURIComponent(res.issueId)}`);
    } catch (err) {
      if (handleAuthError(err)) return;
      setFailure({ id: item.couponId, text: errorText(err) });
      setBusy(false);
      nearby.reload();
    }
  };

  const active = mine.data?.items.filter((c) => c.status === 'active') ?? [];
  const data = nearby.data;

  return (
    <main className="px-5 pb-8">
      <TopBar title="쿠폰 교환" onBack={back} />
      {nearby.loading && !data ? (
        <div aria-busy="true" className="mt-3 flex flex-col gap-3">
          <Spinner />
          <Skeleton shape="card" className="h-24" />
          <Skeleton shape="card" />
          <Skeleton shape="card" />
        </div>
      ) : nearby.error && !data ? (
        <div className="mt-3">
          <ApiErrorState error={nearby.error} onRetry={nearby.reload} />
        </div>
      ) : data ? (
        <>
          <Hero className="mt-3" label="사용 가능 포인트" value={data.balance} unit="P" />

          {active.length > 0 ? (
            <section aria-labelledby="my-coupons-title" className="mt-6">
              <h2 id="my-coupons-title" className="text-section font-extrabold text-ink">
                내 쿠폰 {active.length}장
              </h2>
              <ul className="mt-2 flex flex-col gap-2">
                {active.map((c) => (
                  <li key={c.id}>
                    <Link
                      href={`/me/coupons/pass?id=${encodeURIComponent(c.id)}`}
                      className="flex min-h-11 items-center gap-3 rounded-card border border-line bg-surface px-4 py-3"
                    >
                      <Ticket size={20} strokeWidth={1.8} aria-hidden="true" className="shrink-0 text-primary" />
                      <span className="min-w-0 flex-1">
                        <span className="block text-card-title font-bold text-ink">{c.title}</span>
                        <span className="block text-caption font-medium text-sub">
                          {c.partnerName} · <span className="whitespace-nowrap">{formatDate(c.expiresAt)}까지</span>
                        </span>
                      </span>
                      <span className="whitespace-nowrap text-label font-bold text-primary">쿠폰 패스</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          <section aria-labelledby="shops-title" className="mt-6">
            <h2 id="shops-title" className="text-section font-extrabold text-ink">
              동네 가게 쿠폰
            </h2>
            {data.items.length === 0 ? (
              <EmptyState
                title="지금 교환할 수 있는 쿠폰이 없어요"
                description="제휴 상점이 늘면 여기에 보여요."
                action={
                  <Link href="/me/points" className={buttonClassName({})}>
                    포인트 내역 보기
                  </Link>
                }
              />
            ) : (
              <ul className="mt-2 flex flex-col gap-3">
                {data.items.map((item, i) => (
                  <ShopCard
                    key={item.couponId}
                    item={item}
                    emphasis={i === 0}
                    confirming={confirmId === item.couponId}
                    busy={busy && confirmId === item.couponId}
                    error={failure?.id === item.couponId ? failure.text : null}
                    onAsk={() => {
                      setFailure(null);
                      setConfirmId(item.couponId);
                    }}
                    onCancel={() => setConfirmId(null)}
                    onConfirm={() => void redeem(item)}
                  />
                ))}
              </ul>
            )}
            <p className="mt-4 text-caption font-medium text-sub">
              최근 참여한 곳에서 가까운 가게부터 보여요. 쿠폰은 상점 직원이 확인 번호를 넣어야 사용 처리돼요.
            </p>
          </section>
        </>
      ) : null}
    </main>
  );
}
