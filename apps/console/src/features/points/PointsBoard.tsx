'use client';

import { ledgerReasonLabels } from '@youp/core';
import { budgetSourceLabels } from '@youp/core/contracts/rewards';
import { Button, Card, DataTable, EmptyState, ErrorState, KpiTile, Skeleton, Spinner, formatNumber } from '@youp/ui';
import { PageHeader } from '@/components/PageHeader';
import { errorMessage, useApi } from '@/lib/api';
import { HIDDEN, kValue, rewardsApi } from '@/lib/api-rewards';
import { formatDateTime } from '@/lib/format';

const points = (n: number) => `${formatNumber(n)}P`;

function monthLabel(isoDate: string): string {
  const [y, m] = isoDate.split('-');
  return y && m ? `${Number(y)}년 ${Number(m)}월` : isoDate;
}

/** 콘솔 포인트·예산 (/points). 개인 식별 없음: 원장은 U-XXXX, 합계는 5명 미만 ‘—’. 화면에서 고치는 기능은 없다. */
export function PointsBoard() {
  const { data, error, loading, reload } = useApi('admin-points', () => rewardsApi.admin.points());

  const header = (
    <PageHeader
      title="포인트·예산"
      description={data ? `${monthLabel(data.month)} 기준 · 청년은 해시 4자리(U-XXXX)로만 보여요.` : '포인트 규칙 · 재원 · 적립과 사용'}
      right={
        <Button variant="outline" size="console" onClick={reload} disabled={loading}>
          새로 고침
        </Button>
      }
    />
  );

  if (!data) {
    return (
      <>
        {header}
        {error ? (
          <Card padding="console">
            <ErrorState description={errorMessage(error)} onRetry={reload} size="console" />
          </Card>
        ) : (
          <div aria-busy="true" className="grid gap-3.5 tablet:grid-cols-2 desktop:grid-cols-4">
            <Spinner className="sr-only" />
            <Skeleton shape="card" />
            <Skeleton shape="card" />
            <Skeleton shape="card" />
            <Skeleton shape="card" />
          </div>
        )}
      </>
    );
  }

  return (
    <>
      {header}
      <div className="grid gap-3.5 tablet:grid-cols-2 desktop:grid-cols-4">
        <KpiTile label="이번 달 적립" value={kValue(data.totals.earned, formatNumber)} unit={data.totals.earned === null ? undefined : 'P'} />
        <KpiTile label="이번 달 쿠폰 사용" value={kValue(data.totals.redeemed, formatNumber)} unit={data.totals.redeemed === null ? undefined : 'P'} />
        <KpiTile label="적립한 청년" value={kValue(data.totals.earners, formatNumber)} unit={data.totals.earners === null ? undefined : '명'} />
        <KpiTile label="이번 달 재원" value={data.budgetTotalWon} unit="원" caption="1P = 1원 상당" />
      </div>
      <p className="mt-2 text-caption text-muted">{HIDDEN}: 5명 미만이라 숨긴 값이에요.</p>

      <div className="mt-3.5 grid gap-3.5 desktop:grid-cols-2">
        <Card as="section" padding="console" aria-labelledby="budget-title">
          <h2 id="budget-title" className="mb-3 text-section font-extrabold">
            보상 재원
          </h2>
          {data.budgets.length === 0 ? (
            <EmptyState title="이번 달 재원이 등록되지 않았어요." description="재원 변경은 L3 제안으로 사람이 승인해요." />
          ) : (
            <DataTable
              caption="이번 달 보상 재원"
              rows={data.budgets}
              getRowKey={(b, i) => `${b.source}-${i}`}
              columns={[
                { key: 'source', header: '재원', cell: (b) => <span className="whitespace-nowrap font-bold">{budgetSourceLabels[b.source]}</span> },
                { key: 'amount', header: '금액', numeric: true, cell: (b) => `${formatNumber(b.amountWon)}원` },
                { key: 'note', header: '메모', cell: (b) => b.note ?? '' },
              ]}
            />
          )}
        </Card>

        <Card as="section" padding="console" aria-labelledby="partner-title">
          <h2 id="partner-title" className="mb-3 text-section font-extrabold">
            제휴 상점 쿠폰 (이번 달)
          </h2>
          <DataTable
            caption="제휴 상점별 쿠폰 발급과 사용"
            rows={data.partners}
            getRowKey={(p) => p.id}
            emptyText="등록된 제휴 상점이 없어요."
            columns={[
              { key: 'name', header: '상점', cell: (p) => <span className="font-bold">{p.name}</span> },
              { key: 'issued', header: '교환', numeric: true, cell: (p) => kValue(p.issued, (n) => `${formatNumber(n)}장`) },
              { key: 'used', header: '사용', numeric: true, cell: (p) => kValue(p.used, (n) => `${formatNumber(n)}장`) },
            ]}
          />
        </Card>
      </div>

      <Card as="section" padding="console" className="mt-3.5" aria-labelledby="rules-title">
        <h2 id="rules-title" className="text-section font-extrabold">
          포인트 규칙
        </h2>
        <p className="mb-3 text-label text-sub">읽기 전용이에요. 규칙을 바꾸려면 L3 변경 제안을 사람이 승인해야 해요.</p>
        <DataTable
          caption="포인트 규칙"
          rows={data.rules}
          getRowKey={(r) => r.code}
          columns={[
            { key: 'label', header: '항목', cell: (r) => <span className="font-bold">{r.label}</span> },
            {
              key: 'amount',
              header: '포인트',
              numeric: true,
              cell: (r) => (r.amountMin === r.amountMax ? points(r.amountMin) : `${points(r.amountMin)}~${points(r.amountMax)}`),
            },
            { key: 'limit', header: '조건', cell: (r) => r.limitNote ?? '' },
          ]}
        />
      </Card>

      <Card as="section" padding="console" className="mt-3.5" aria-labelledby="ledger-title">
        <h2 id="ledger-title" className="text-section font-extrabold">
          최근 원장
        </h2>
        <p className="mb-3 text-label text-sub">최근 90일 중 최신 50건 · 청년은 해시 앞 4자리만 보여요.</p>
        <DataTable
          caption="최근 포인트 원장"
          rows={data.ledger}
          getRowKey={(l) => String(l.id)}
          emptyText="최근 90일 원장이 없어요."
          columns={[
            { key: 'at', header: '시각', numeric: true, align: 'left', cell: (l) => formatDateTime(l.createdAt) },
            { key: 'user', header: '청년', cell: (l) => <span className="whitespace-nowrap font-bold">{l.userTag}</span> },
            { key: 'reason', header: '내용', cell: (l) => ledgerReasonLabels[l.reason] ?? l.reason },
            {
              key: 'amount',
              header: '포인트',
              numeric: true,
              cell: (l) => (
                <span className={l.amount > 0 ? 'font-bold text-primary' : 'font-bold text-ink'}>
                  {l.amount > 0 ? '+' : '−'}
                  {points(Math.abs(l.amount))}
                </span>
              ),
            },
          ]}
        />
      </Card>
    </>
  );
}
