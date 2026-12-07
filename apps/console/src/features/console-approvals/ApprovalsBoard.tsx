'use client';

import { useState } from 'react';
import { ApiRequestError, type AdminHoldsResponse } from '@youp/core';
import { Button, Card, DataTable, EmptyState, ErrorState, Segmented, Skeleton, Spinner, cx, formatNumber } from '@youp/ui';
import { api, errorMessage, handleUnauthorized, notifyDataChanged, useApi } from '@/lib/api';
import { formatDateTime } from '@/lib/format';
import { ProposalCard, type Decision, type Proposal } from './ProposalCard';

type Hold = AdminHoldsResponse['items'][number];
type Tab = 'proposals' | 'holds';

interface Pending<K> {
  id: K;
  decision: Decision;
}

function proposalError(error: unknown, proposal: Proposal): string {
  if (error instanceof ApiRequestError && error.status === 403 && proposal.level === 'L3') {
    return `${errorMessage(error)} L3 제안은 admin 역할만 승인할 수 있어요.`;
  }
  return errorMessage(error);
}

function Loading({ compact }: { compact: boolean }) {
  return (
    <div aria-busy="true" className={cx('grid gap-3.5', !compact && 'desktop:grid-cols-2')}>
      <Spinner className="sr-only" />
      <Skeleton shape="card" />
      <Skeleton shape="card" />
    </div>
  );
}

function Status({ text }: { text: string }) {
  return (
    <p role="status" className="min-h-6 text-label font-bold text-console-primary">
      {text}
    </p>
  );
}

function ProposalsPanel({ compact, onResult }: { compact: boolean; onResult: (text: string) => void }) {
  const { data, error, reload } = useApi('proposals', () => api.admin.proposals());
  const [pending, setPending] = useState<Pending<number> | null>(null);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<{ id: number; text: string } | null>(null);

  if (!data) {
    if (error) return <ErrorState description={errorMessage(error)} onRetry={reload} size="console" />;
    return <Loading compact={compact} />;
  }
  const items = data.items.filter((p) => p.status === 'pending');
  if (items.length === 0) {
    return <EmptyState title="기다리는 AI 제안이 없어요." description="새 제안이 오면 여기와 사이드바 배지에 보여요." />;
  }

  async function decide(proposal: Proposal, decision: Decision) {
    setBusy(true);
    setFailure(null);
    try {
      await api.admin.decideProposal(proposal.id, decision === 'approve');
      setPending(null);
      onResult(`‘${proposal.title}’ 제안을 ${decision === 'approve' ? '승인했어요' : '반려했어요'}.`);
      notifyDataChanged();
    } catch (err) {
      if (handleUnauthorized(err)) return;
      setFailure({ id: proposal.id, text: proposalError(err, proposal) });
    } finally {
      setBusy(false);
    }
  }

  return (
    <ul className={cx('grid gap-3.5', !compact && 'desktop:grid-cols-2')}>
      {items.map((p) => (
        <ProposalCard
          key={p.id}
          proposal={p}
          compact={compact}
          confirming={pending?.id === p.id ? pending.decision : null}
          busy={busy && pending?.id === p.id}
          error={failure?.id === p.id ? failure.text : undefined}
          onAsk={(decision) => {
            setFailure(null);
            setPending({ id: p.id, decision });
          }}
          onCancel={() => setPending(null)}
          onConfirm={(decision) => void decide(p, decision)}
        />
      ))}
    </ul>
  );
}

function HoldActions({
  hold,
  pending,
  busy,
  compact,
  onAsk,
  onCancel,
  onConfirm,
}: {
  hold: Hold;
  pending: Decision | null;
  busy: boolean;
  compact: boolean;
  onAsk: (d: Decision) => void;
  onCancel: () => void;
  onConfirm: (d: Decision) => void;
}) {
  const layout = cx('flex gap-2', compact ? 'flex-col' : 'justify-end');
  if (pending) {
    return (
      <div role="group" aria-label={`${hold.anonId} 결정 확인`} className={layout}>
        <Button size="console" variant={pending === 'approve' ? 'primary' : 'navy'} block={compact} disabled={busy} onClick={() => onConfirm(pending)}>
          {busy ? '처리 중…' : pending === 'approve' ? `${formatNumber(hold.amount)}P 적립 확인` : '유지 확인'}
        </Button>
        <Button size="console" variant="outline" block={compact} disabled={busy} onClick={onCancel}>
          취소
        </Button>
      </div>
    );
  }
  return (
    <div className={layout}>
      <Button size="console" block={compact} onClick={() => onAsk('approve')}>
        적립
      </Button>
      <Button size="console" variant="outline" block={compact} onClick={() => onAsk('reject')}>
        유지
      </Button>
    </div>
  );
}

function HoldsPanel({ compact, onResult }: { compact: boolean; onResult: (text: string) => void }) {
  const { data, error, reload } = useApi('holds', () => api.admin.holds());
  const [pending, setPending] = useState<Pending<string> | null>(null);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<{ id: string; text: string } | null>(null);

  if (!data) {
    if (error) return <ErrorState description={errorMessage(error)} onRetry={reload} size="console" />;
    return <Loading compact={compact} />;
  }
  if (data.items.length === 0) {
    return <EmptyState title="확인할 적립 보류가 없어요." description="같은 기기에서 여러 계정이 인증하면 여기에 쌓여요." />;
  }

  async function decide(hold: Hold, decision: Decision) {
    setBusy(true);
    setFailure(null);
    try {
      await api.admin.decideHold(hold.id, decision === 'approve');
      setPending(null);
      onResult(
        decision === 'approve'
          ? `${hold.anonId}에게 ${formatNumber(hold.amount)}P를 적립했어요.`
          : `${hold.anonId}의 보류를 유지했어요(적립 안 함).`,
      );
      notifyDataChanged();
    } catch (err) {
      if (handleUnauthorized(err)) return;
      setFailure({ id: hold.id, text: errorMessage(err) });
    } finally {
      setBusy(false);
    }
  }

  const actions = (h: Hold) => (
    <HoldActions
      hold={h}
      compact={compact}
      pending={pending?.id === h.id ? pending.decision : null}
      busy={busy && pending?.id === h.id}
      onAsk={(decision) => {
        setFailure(null);
        setPending({ id: h.id, decision });
      }}
      onCancel={() => setPending(null)}
      onConfirm={(decision) => void decide(h, decision)}
    />
  );
  const failureText = failure ? (
    <p role="alert" className="text-label text-danger">
      {failure.text}
    </p>
  ) : null;

  if (compact) {
    return (
      <ul className="grid gap-3.5">
        {data.items.map((h) => (
          <Card as="li" key={h.id} padding="console" className="flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-card-title font-bold">{h.anonId}</span>
              <span className="whitespace-nowrap text-section font-extrabold tabular-nums">{formatNumber(h.amount)}P</span>
            </div>
            <p className="text-table text-ink">{h.eventTitle}</p>
            <p className="text-caption text-muted">
              {h.ruleCode} · <span className="whitespace-nowrap">{formatDateTime(h.createdAt)}</span>
            </p>
            {actions(h)}
            {failure?.id === h.id ? failureText : null}
          </Card>
        ))}
      </ul>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <p className="text-label text-sub">‘적립’은 보류된 포인트를 지급하고, ‘유지’는 지급하지 않고 닫아요. 결정은 감사 로그에 남아요.</p>
      <DataTable
        caption="적립 보류 목록"
        rows={data.items}
        getRowKey={(h) => h.id}
        selectedKey={pending?.id}
        columns={[
          { key: 'anon', header: '익명 ID', cell: (h) => <span className="whitespace-nowrap font-bold">{h.anonId}</span> },
          { key: 'amount', header: '금액', numeric: true, cell: (h) => `${formatNumber(h.amount)}P` },
          { key: 'rule', header: '규칙', cell: (h) => <span className="whitespace-nowrap">{h.ruleCode}</span> },
          { key: 'event', header: '행사', cell: (h) => h.eventTitle },
          { key: 'at', header: '시각', numeric: true, align: 'left', cell: (h) => formatDateTime(h.createdAt) },
          { key: 'act', header: '처리', align: 'right', cell: (h) => actions(h) },
        ]}
      />
      {failureText}
    </div>
  );
}

export function ApprovalsBoard({ compact = false }: { compact?: boolean }) {
  const [tab, setTab] = useState<Tab>('proposals');
  const [result, setResult] = useState('');
  const overview = useApi('overview', () => api.admin.overview());
  const counts = overview.data;

  return (
    <div className="flex flex-col gap-4">
      <Segmented
        label="승인함 종류"
        value={tab}
        block={compact}
        onChange={(value) => {
          setTab(value);
          setResult('');
        }}
        options={[
          { value: 'proposals', label: counts ? `AI 제안 ${counts.pendingProposals}` : 'AI 제안' },
          { value: 'holds', label: counts ? `적립 보류 ${counts.pendingHolds}` : '적립 보류' },
        ]}
      />
      <Status text={result} />
      {tab === 'proposals' ? <ProposalsPanel compact={compact} onResult={setResult} /> : <HoldsPanel compact={compact} onResult={setResult} />}
    </div>
  );
}
