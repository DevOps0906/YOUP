'use client';

import type { AdminProposalsResponse } from '@youp/core';
import { Button, Card, Tag, cx } from '@youp/ui';
import { formatDateTime } from '@/lib/format';

export type Proposal = AdminProposalsResponse['items'][number];

const MAX_PAYLOAD_ROWS = 5;
const MAX_VALUE_LENGTH = 60;

function shorten(text: string): string {
  return text.length > MAX_VALUE_LENGTH ? `${text.slice(0, MAX_VALUE_LENGTH)}…` : text;
}

function valueText(value: unknown): string {
  if (value === null || value === undefined) return '—';
  if (typeof value === 'string') return shorten(value);
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  try {
    return shorten(JSON.stringify(value));
  } catch {
    return '—';
  }
}

/** payload 요약: 객체면 앞 5개 항목, 아니면 한 줄 */
function payloadRows(payload: unknown): Array<[string, string]> {
  if (payload === null || payload === undefined) return [];
  if (typeof payload === 'object' && !Array.isArray(payload)) {
    return Object.entries(payload as Record<string, unknown>)
      .slice(0, MAX_PAYLOAD_ROWS)
      .map(([k, v]) => [k, valueText(v)]);
  }
  return [['내용', valueText(payload)]];
}

export type Decision = 'approve' | 'reject';

export interface ProposalCardProps {
  proposal: Proposal;
  /** 확인 단계에 있는 결정 */
  confirming: Decision | null;
  busy: boolean;
  error?: string;
  compact?: boolean;
  onAsk: (decision: Decision) => void;
  onCancel: () => void;
  onConfirm: (decision: Decision) => void;
}

export function ProposalCard({ proposal, confirming, busy, error, compact = false, onAsk, onCancel, onConfirm }: ProposalCardProps) {
  const rows = payloadRows(proposal.payload);
  const isL3 = proposal.level === 'L3';
  const titleId = `proposal-${proposal.id}-title`;

  return (
    <Card as="li" padding="console" aria-labelledby={titleId} className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <Tag tone={isL3 ? 'danger' : 'warn'}>{proposal.level}</Tag>
        <Tag tone="neutral">{proposal.kind}</Tag>
        <span className="ml-auto whitespace-nowrap text-caption text-muted">
          {proposal.agentCode} · {formatDateTime(proposal.createdAt)}
        </span>
      </div>
      <h3 id={titleId} className="text-section font-bold">
        {proposal.title}
      </h3>
      <div>
        <p className="text-label font-bold text-sub">근거</p>
        <p className="text-table text-ink">{proposal.rationale}</p>
      </div>
      {proposal.impact ? (
        <div>
          <p className="text-label font-bold text-sub">영향</p>
          <p className="text-table text-ink">{proposal.impact}</p>
        </div>
      ) : null}
      {rows.length > 0 ? (
        <dl className="rounded-notice bg-bg-console px-4 py-3 text-label">
          {rows.map(([k, v]) => (
            <div key={k} className="flex gap-3 py-0.5">
              <dt className="w-28 shrink-0 font-bold text-sub">{k}</dt>
              <dd className="min-w-0 break-all text-ink">{v}</dd>
            </div>
          ))}
        </dl>
      ) : null}
      {isL3 ? <p className="text-caption text-danger">L3 제안은 admin 역할만 승인할 수 있어요.</p> : null}

      {confirming ? (
        <div role="group" aria-label="결정 확인" className="rounded-notice border border-line px-4 py-3">
          <p className="text-label font-bold">
            {confirming === 'approve' ? '이 제안을 승인하고 실행할까요?' : '이 제안을 반려할까요?'} 결정은 감사 로그에 남아요.
          </p>
          <div className={cx('mt-3 flex gap-2', compact && 'flex-col')}>
            <Button
              size="console"
              variant={confirming === 'approve' ? 'primary' : 'navy'}
              block={compact}
              disabled={busy}
              onClick={() => onConfirm(confirming)}
            >
              {busy ? '처리 중…' : confirming === 'approve' ? '승인하고 실행' : '반려하기'}
            </Button>
            <Button size="console" variant="outline" block={compact} disabled={busy} onClick={onCancel}>
              취소
            </Button>
          </div>
        </div>
      ) : (
        <div className={cx('flex gap-2', compact && 'flex-col')}>
          <Button size="console" block={compact} onClick={() => onAsk('approve')}>
            승인
          </Button>
          <Button size="console" variant="outline" block={compact} onClick={() => onAsk('reject')}>
            반려
          </Button>
        </div>
      )}
      {error ? (
        <p role="alert" className="text-label text-danger">
          {error}
        </p>
      ) : null}
    </Card>
  );
}
