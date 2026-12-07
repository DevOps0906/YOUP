'use client';

import type { AuditActorFilter, AuditLevelFilter, AuditRow } from '@youp/core/contracts/rewards';
import { Button, Card, DataTable, ErrorState, Segmented, Skeleton, Spinner, Tag, formatNumber } from '@youp/ui';
import type { TagTone } from '@youp/ui';
import { Download, Search } from 'lucide-react';
import { useId, useState } from 'react';
import { PageHeader } from '@/components/PageHeader';
import { errorMessage, handleUnauthorized, useApi } from '@/lib/api';
import { rewardsApi } from '@/lib/api-rewards';
import { formatDateTime } from '@/lib/format';

const actorOptions: { value: AuditActorFilter; label: string }[] = [
  { value: 'all', label: '전체' },
  { value: 'operator', label: '운영자' },
  { value: 'agent', label: 'AI' },
  { value: 'system', label: '시스템' },
  { value: 'youth', label: '청년' },
];

const levelOptions: { value: AuditLevelFilter; label: string }[] = [
  { value: 'all', label: '전체' },
  { value: 'L0', label: 'L0' },
  { value: 'L1', label: 'L1' },
  { value: 'L2', label: 'L2' },
  { value: 'L3', label: 'L3' },
];

const actorLabels: Record<AuditRow['actorType'], string> = { operator: '운영자', agent: 'AI', system: '시스템', youth: '청년' };
const levelTones: Record<AuditRow['level'], TagTone> = { L0: 'neutral', L1: 'blue', L2: 'warn', L3: 'danger' };

/** 감사 로그 (/audit). 읽기 전용 · 페이지 50행 · 지금 거른 조건 그대로 CSV. */
export function AuditLog() {
  const searchId = useId();
  const [actor, setActor] = useState<AuditActorFilter>('all');
  const [level, setLevel] = useState<AuditLevelFilter>('all');
  const [draft, setDraft] = useState('');
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const [csvBusy, setCsvBusy] = useState(false);
  const [csvError, setCsvError] = useState<string | null>(null);

  const { data, error, loading, reload } = useApi(`audit-${actor}-${level}-${q}-${page}`, () =>
    rewardsApi.admin.audit({ page, actor, level, q: q || undefined }),
  );
  const pages = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1;

  const download = async () => {
    setCsvBusy(true);
    setCsvError(null);
    try {
      const blob = await rewardsApi.admin.auditCsv({ actor, level, q: q || undefined });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `youp-audit-${actor}-${level}.csv`;
      document.body.append(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      if (handleUnauthorized(err)) return;
      setCsvError(errorMessage(err));
    } finally {
      setCsvBusy(false);
    }
  };

  return (
    <>
      <PageHeader
        title="감사 로그"
        description="사람·AI·시스템의 모든 실행 기록이에요. 고치거나 지울 수 없어요."
        right={
          <Button size="console" variant="outline" icon={<Download size={18} aria-hidden="true" />} onClick={() => void download()} disabled={csvBusy}>
            {csvBusy ? '내려받는 중…' : 'CSV 내려받기'}
          </Button>
        }
      />

      <div className="mb-4 flex flex-wrap items-end gap-3">
        <Segmented
          label="주체"
          value={actor}
          onChange={(v) => {
            setActor(v);
            setPage(1);
          }}
          options={actorOptions}
        />
        <Segmented
          label="등급"
          value={level}
          onChange={(v) => {
            setLevel(v);
            setPage(1);
          }}
          options={levelOptions}
        />
        <form
          role="search"
          className="flex items-center gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            setQ(draft.trim());
            setPage(1);
          }}
        >
          <label htmlFor={searchId} className="sr-only">
            동작 이름으로 찾기
          </label>
          <input
            id={searchId}
            type="search"
            value={draft}
            maxLength={40}
            placeholder="동작 찾기 (예: points)"
            onChange={(e) => setDraft(e.target.value)}
            className="h-11 w-56 rounded-button-console border border-line bg-surface px-3 text-table text-ink"
          />
          <Button size="console" variant="outline" type="submit" icon={<Search size={18} aria-hidden="true" />}>
            찾기
          </Button>
        </form>
      </div>
      {csvError ? (
        <p role="alert" className="mb-3 text-label text-danger">
          {csvError}
        </p>
      ) : null}

      <Card padding="console">
        {!data ? (
          error ? (
            <ErrorState description={errorMessage(error)} onRetry={reload} size="console" />
          ) : (
            <div aria-busy="true" className="flex flex-col gap-3">
              <Spinner className="sr-only" />
              <Skeleton />
              <Skeleton />
              <Skeleton />
            </div>
          )
        ) : (
          <>
            <p role="status" className="mb-3 text-label text-sub" aria-busy={loading}>
              총 {formatNumber(data.total)}건 · {data.page} / {pages} 페이지
            </p>
            <DataTable
              caption="감사 로그"
              rows={data.items}
              getRowKey={(r) => String(r.id)}
              emptyText="조건에 맞는 기록이 없어요."
              columns={[
                { key: 'at', header: '시각', numeric: true, align: 'left', cell: (r) => formatDateTime(r.at) },
                {
                  key: 'actor',
                  header: '주체',
                  cell: (r) => (
                    <span className="whitespace-nowrap">
                      <span className="font-bold">{actorLabels[r.actorType]}</span> <span className="text-sub">{r.actorId}</span>
                    </span>
                  ),
                },
                { key: 'level', header: '등급', cell: (r) => <Tag tone={levelTones[r.level]}>{r.level}</Tag> },
                { key: 'action', header: '동작', cell: (r) => <span className="whitespace-nowrap font-bold">{r.action}</span> },
                {
                  key: 'target',
                  header: '대상',
                  cell: (r) => (r.targetType ? `${r.targetType}${r.targetId ? ` · ${r.targetId}` : ''}` : ''),
                },
                { key: 'result', header: '결과', cell: (r) => r.result },
              ]}
            />
            <nav aria-label="감사 로그 페이지" className="mt-4 flex items-center justify-end gap-2">
              <Button size="console" variant="outline" disabled={page <= 1 || loading} onClick={() => setPage((p) => Math.max(1, p - 1))}>
                이전
              </Button>
              <Button size="console" variant="outline" disabled={page >= pages || loading} onClick={() => setPage((p) => p + 1)}>
                다음
              </Button>
            </nav>
          </>
        )}
      </Card>
      <p className="mt-3 text-caption text-muted">
        1년 보관 · 페이지당 50행 · 청년은 해시 4자리(U-XXXX)로만 보여요. CSV는 지금 거른 조건 그대로(최대 1만 행) 내려받고, 내려받은 일도 기록돼요.
      </p>
    </>
  );
}
