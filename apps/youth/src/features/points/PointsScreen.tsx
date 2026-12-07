'use client';

import { ledgerReasonLabels } from '@youp/core';
import { EmptyState, Hero, LedgerRow, Notice, Skeleton, Spinner, TopBar, buttonClassName, formatNumber } from '@youp/ui';
import { Clock } from 'lucide-react';
import Link from 'next/link';
import { ApiErrorState } from '@/components/StatusViews';
import { api } from '@/lib/api';
import { formatShortDate } from '@/lib/format';
import { useApi } from '@/lib/useApi';
import { useBack } from '@/lib/useBack';

/** 포인트 · 원장 내역. 금액은 모두 서버 값 그대로. */
export function PointsScreen() {
  const back = useBack('/me');
  const { data, error, loading, reload } = useApi(() => api.points(), []);
  const held = data?.holds.filter((h) => h.status === 'held') ?? [];

  return (
    <main className="px-5">
      <TopBar title="포인트" onBack={back} />
      {loading ? (
        <div aria-busy="true" className="mt-3 flex flex-col gap-3">
          <Spinner />
          <Skeleton shape="card" className="h-28" />
          <Skeleton />
          <Skeleton />
          <Skeleton />
        </div>
      ) : error || !data ? (
        <ApiErrorState error={error} onRetry={reload} />
      ) : (
        <>
          <Hero
            className="mt-3"
            label="사용 가능 포인트"
            value={data.balance}
            unit="P"
            large
            caption={held.length > 0 ? `적립 확인 중 ${held.length}건` : undefined}
          />
          {data.expiringIn30Days > 0 ? (
            <Notice tone="warn" title="소멸 예정" icon={<Clock size={18} strokeWidth={1.8} aria-hidden="true" />} className="mt-3">
              <span className="whitespace-nowrap font-bold">{formatNumber(data.expiringIn30Days)}P</span>가 30일 안에 사라져요.
            </Notice>
          ) : null}

          {held.length > 0 ? (
            <section aria-labelledby="hold-title" className="mt-6">
              <h2 id="hold-title" className="text-section font-extrabold text-ink">
                적립 확인 중
              </h2>
              <p className="mt-0.5 text-caption font-medium text-sub">확인이 끝나면 잔액에 더해져요. 보통 며칠 안에 끝나요.</p>
              <ul className="mt-2">
                {held.map((h) => (
                  <li key={h.id} className="list-none">
                    <Link href={`/me/points/hold?id=${encodeURIComponent(h.id)}`} className="block rounded-button-app hover:bg-bg-app">
                      <LedgerRow
                        as="div"
                        date={formatShortDate(h.createdAt)}
                        title="참여 인증 · 자세히"
                        amount={h.amount}
                        pending
                        pendingLabel="확인 중"
                      />
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          <Link
            href="/me/coupons"
            className={buttonClassName({ variant: 'outline', block: true, className: 'mt-4' })}
          >
            포인트로 쿠폰 교환하기
          </Link>

          <section aria-labelledby="ledger-title" className="mt-6">
            <h2 id="ledger-title" className="text-section font-extrabold text-ink">
              최근 내역
            </h2>
            {data.ledger.length === 0 ? (
              <EmptyState
                title="아직 포인트 내역이 없어요"
                description="활동에 참여하고 인증하면 여기에 쌓여요."
                action={
                  <Link href="/today" className={buttonClassName({})}>
                    오늘의 할 일 보기
                  </Link>
                }
              />
            ) : (
              <ul className="mt-2">
                {data.ledger.map((row) => (
                  <LedgerRow
                    key={row.id}
                    date={formatShortDate(row.createdAt)}
                    title={ledgerReasonLabels[row.reason] ?? '포인트'}
                    description={row.expiresOn ? `${row.expiresOn.replaceAll('-', '.')} 소멸 예정` : undefined}
                    amount={row.amount}
                  />
                ))}
              </ul>
            )}
          </section>
        </>
      )}
    </main>
  );
}
