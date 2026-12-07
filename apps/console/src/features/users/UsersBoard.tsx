'use client';

import type { AdminOperatorRole, AdminUsersResponse } from '@youp/core/contracts';
import { Card, DataTable, ErrorState, KpiTile, Segmented, Skeleton, Spinner, Tag, formatNumber } from '@youp/ui';
import type { TagTone } from '@youp/ui';
import { useState } from 'react';
import { PageHeader } from '@/components/PageHeader';
import { api, errorMessage, useApi } from '@/lib/api';
import { formatDateTime } from '@/lib/format';
import { ROLE_LABEL } from '@/lib/session';

type Filter = 'all' | AdminOperatorRole | 'youth';
type Row =
  | { kind: 'operator'; key: string; data: AdminUsersResponse['operators'][number] }
  | { kind: 'youth'; key: string; data: AdminUsersResponse['youth'][number] };

const roleTones: Record<AdminOperatorRole, TagTone> = { admin: 'navy', manager: 'blue', viewer: 'neutral' };

function roleTag(row: Row) {
  if (row.kind === 'youth') return <Tag tone="mint">청년</Tag>;
  return <Tag tone={roleTones[row.data.role]}>{ROLE_LABEL[row.data.role]}</Tag>;
}

/** 유저 관리 (/users). 운영자는 역할별 명단, 청년은 익명 ID(U-XXXX)만 — 이름·연락처·연령대는 보이지 않는다. */
export function UsersBoard() {
  const [filter, setFilter] = useState<Filter>('all');
  const { data, error, loading, reload } = useApi('admin-users', () => api.admin.users());

  const count = (role: AdminOperatorRole) => data?.operators.filter((o) => o.role === role).length ?? 0;
  const options: { value: Filter; label: string }[] = [
    { value: 'all', label: '전체' },
    { value: 'admin', label: `관리자 ${count('admin')}` },
    { value: 'manager', label: `담당자 ${count('manager')}` },
    { value: 'viewer', label: `보기 전용 ${count('viewer')}` },
    { value: 'youth', label: `청년 ${data?.youthTotal ?? 0}` },
  ];

  const rows: Row[] = data
    ? [
        ...data.operators
          .filter((o) => filter === 'all' || filter === o.role)
          .map((o): Row => ({ kind: 'operator', key: o.tag, data: o })),
        ...(filter === 'all' || filter === 'youth' ? data.youth.map((y): Row => ({ kind: 'youth', key: y.tag + y.joinedAt, data: y })) : []),
      ]
    : [];

  return (
    <>
      <PageHeader title="유저 관리" description="기관 운영자와 생활권 청년 회원을 역할별로 봐요. 청년은 익명 ID로만 보여요." />

      {!data ? (
        error ? (
          <Card padding="console">
            <ErrorState description={errorMessage(error)} onRetry={reload} size="console" />
          </Card>
        ) : (
          <div aria-busy="true" className="flex flex-col gap-3">
            <Spinner className="sr-only" />
            <Skeleton shape="card" />
            <Skeleton />
            <Skeleton />
          </div>
        )
      ) : (
        <>
          <section aria-label="역할별 인원" className="mb-3.5 grid gap-3.5 tablet:grid-cols-4">
            <KpiTile label="관리자" value={count('admin')} unit="명" caption="모든 결정 · L3 승인" />
            <KpiTile label="담당자" value={count('manager')} unit="명" caption="승인함 · 보류 결정" />
            <KpiTile label="보기 전용" value={count('viewer')} unit="명" caption="읽기만" />
            <KpiTile label="청년 회원" value={data.youthTotal} unit="명" caption="이 기관 생활권 가입자" />
          </section>

          <div className="mb-4">
            <Segmented label="역할" value={filter} onChange={setFilter} options={options} />
          </div>

          <Card padding="console">
            <p role="status" className="mb-3 text-label text-sub" aria-busy={loading}>
              {formatNumber(rows.length)}명
              {(filter === 'all' || filter === 'youth') && data.youthTotal > data.youth.length
                ? ` · 청년은 최근 가입 ${formatNumber(data.youth.length)}명까지 보여요`
                : ''}
            </p>
            <DataTable
              caption="유저 목록"
              rows={rows}
              getRowKey={(r) => r.key}
              emptyText="이 역할의 유저가 없어요."
              columns={[
                { key: 'role', header: '역할', cell: roleTag },
                {
                  key: 'id',
                  header: '유저',
                  cell: (r) => (
                    <span className="whitespace-nowrap">
                      <span className="font-bold">{r.data.tag}</span>
                      {r.kind === 'operator' && r.data.email ? <span className="text-sub"> · {r.data.email}</span> : null}
                      {r.kind === 'operator' && r.data.isMe ? <span className="text-sub"> (나)</span> : null}
                    </span>
                  ),
                },
                { key: 'joined', header: '가입', numeric: true, align: 'left', cell: (r) => formatDateTime(r.data.joinedAt) },
                { key: 'stage', header: '단계', cell: (r) => (r.kind === 'youth' ? `${r.data.stage}단계` : '') },
                { key: 'checkins', header: '참여', numeric: true, cell: (r) => (r.kind === 'youth' ? `${formatNumber(r.data.checkins)}회` : '') },
                {
                  key: 'last',
                  header: '마지막 참여',
                  numeric: true,
                  align: 'left',
                  cell: (r) => (r.kind === 'youth' ? (r.data.lastCheckinAt ? formatDateTime(r.data.lastCheckinAt) : '아직 없음') : ''),
                },
                {
                  key: 'status',
                  header: '상태',
                  cell: (r) => (r.kind === 'youth' && r.data.status === 'deleted' ? <Tag tone="neutral">탈퇴</Tag> : <Tag tone="white">활동</Tag>),
                },
              ]}
            />
          </Card>
          <p className="mt-3 text-caption text-muted">
            청년 회원은 해시 4자리(U-XXXX)로만 보여요. 이름·연락처·연령대는 운영자에게 보이지 않아요. 운영자 이메일은 실제 로그인 계정일 때만 보여요.
          </p>
        </>
      )}
    </>
  );
}
