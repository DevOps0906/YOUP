'use client';

import { useEffect, useId, useState } from 'react';
import Link from 'next/link';
import { Lock } from 'lucide-react';
import { stageLabels } from '@youp/core';
import type { AdminEventItem, AdminEventsResponse, UpdatePreviewRequest } from '@youp/core/contracts/ai';
import {
  Button,
  Card,
  DataTable,
  EmptyState,
  ErrorState,
  KVList,
  KVRow,
  KpiTile,
  Notice,
  Segmented,
  Skeleton,
  Spinner,
  Tag,
  type TagTone,
  buttonClassName,
  formatNumber,
} from '@youp/ui';
import { errorMessage, handleUnauthorized, notifyDataChanged, useApi } from '@/lib/api';
import { aiApi } from '@/lib/api-ai';
import { formatDateTime } from '@/lib/format';

type Filter = 'all' | 'pending' | 'published' | 'other';

const STATUS: Record<AdminEventItem['status'], { label: string; tone: TagTone }> = {
  draft: { label: '초안', tone: 'neutral' },
  pending_approval: { label: '승인 대기', tone: 'warn' },
  published: { label: '게시됨', tone: 'mint' },
  closed: { label: '마감', tone: 'neutral' },
  rejected: { label: '반려', tone: 'danger' },
};

const PREVIEW_STATUS: Record<string, { label: string; tone: TagTone }> = {
  draft: { label: 'AI 초안', tone: 'blue' },
  approved: { label: '승인됨', tone: 'mint' },
  edited: { label: '운영자 수정', tone: 'navy' },
};

const KIND: Record<string, string> = {
  online: '온라인',
  exhibition: '전시',
  performance: '공연',
  class: '클래스',
  walk_mission: '걷기 미션',
  book: '책',
  volunteer: '봉사',
  civic: '시민 참여',
  job_experience: '직업 체험',
  other: '기타',
};

const RUBRIC: ReadonlyArray<{ key: keyof NonNullable<AdminEventItem['burdenRubric']>; label: string }> = [
  { key: 'talk', label: '말할 일' },
  { key: 'crowd', label: '인원' },
  { key: 'duration', label: '시간' },
  { key: 'apply', label: '신청' },
];

const QUESTIONS: ReadonlyArray<{ key: keyof UpdatePreviewRequest; label: string }> = [
  { key: 'entry', label: '들어갈 때' },
  { key: 'duration', label: '걸리는 시간' },
  { key: 'crowd', label: '사람 수' },
  { key: 'talk', label: '말할 일' },
];

const SOURCE_TYPE: Record<string, string> = {
  culture_portal: '문화포털',
  public_data_api: '공공데이터',
  district_notice: '구청 공지',
  foundation_notice: '재단 공지',
  center_mission: '센터 미션',
  agency_link: '기관 링크',
  manual: '직접 입력',
};

function matches(e: AdminEventItem, f: Filter): boolean {
  if (f === 'all') return true;
  if (f === 'pending') return e.status === 'pending_approval' || e.status === 'draft';
  if (f === 'published') return e.status === 'published';
  return e.status === 'closed' || e.status === 'rejected';
}

function when(e: AdminEventItem): string {
  if (!e.startsAt) return e.isOngoing ? '상시' : '미정';
  return e.endsAt ? `${formatDateTime(e.startsAt)} ~ ${formatDateTime(e.endsAt)}` : formatDateTime(e.startsAt);
}

const won = (n: number) => (n === 0 ? '무료' : `${formatNumber(n)}원`);

function RawPanel({ e }: { e: AdminEventItem }) {
  return (
    <section aria-labelledby="raw-title">
      <div className="flex items-center justify-between gap-2">
        <h3 id="raw-title" className="text-card-title font-extrabold text-ink">
          원문
        </h3>
        <span className="inline-flex items-center gap-1 text-caption font-medium text-muted">
          <Lock size={14} strokeWidth={1.8} aria-hidden="true" />
          읽기 전용
        </span>
      </div>
      <KVList className="mt-2">
        <KVRow label="일시" value={when(e)} />
        <KVRow label="장소" value={e.venueName ?? (e.onlineUrl ? '온라인' : '미정')} />
        <KVRow label="비용" value={won(e.costWon)} nowrap />
        <KVRow label="포인트" value={`+${formatNumber(e.rewardPoints)}P`} nowrap />
        <KVRow label="신청" value={e.requiresApplication ? '사전 신청' : '신청 없음'} />
      </KVList>
      {e.source ? (
        <>
          <p className="mt-2 text-caption font-medium text-sub">
            {SOURCE_TYPE[e.source.type] ?? e.source.type} · 수집 {formatDateTime(e.source.fetchedAt)}
            {e.source.url ? (
              <>
                {' · '}
                <a href={e.source.url} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center font-bold text-console-primary underline">
                  출처 열기
                </a>
              </>
            ) : null}
          </p>
          <pre className="mt-1 max-h-60 overflow-auto whitespace-pre-wrap rounded-notice border border-line bg-bg-console px-4 py-3 font-sans text-table text-ink">
            {e.source.rawText}
          </pre>
        </>
      ) : (
        <p className="mt-2 text-table text-sub">기관이 직접 올린 행사라 수집 원문이 없어요.</p>
      )}
    </section>
  );
}

function PreviewEditor({ e, onSaved }: { e: AdminEventItem; onSaved: (text: string) => void }) {
  const p = e.preview;
  const baseId = useId();
  const [draft, setDraft] = useState<UpdatePreviewRequest | null>(() =>
    p ? { entry: p.entry, duration: p.duration, crowd: p.crowd, talk: p.talk } : null,
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    setDraft(p ? { entry: p.entry, duration: p.duration, crowd: p.crowd, talk: p.talk } : null);
    setError('');
  }, [e.id, p]);

  if (!p || !draft) {
    return (
      <section aria-labelledby="ai-title">
        <h3 id="ai-title" className="text-card-title font-extrabold text-ink">
          AI 미리보기
        </h3>
        <p className="mt-2 text-table text-sub">아직 미리보기 초안이 없어요. 원문이 있으면 미리보기 에이전트가 만들어요.</p>
      </section>
    );
  }
  const status = PREVIEW_STATUS[p.status] ?? { label: p.status, tone: 'neutral' as TagTone };
  const changed = QUESTIONS.some((q) => draft[q.key].trim() !== p[q.key]);
  const empty = QUESTIONS.some((q) => draft[q.key].trim() === '');

  async function save() {
    if (!draft) return;
    setBusy(true);
    setError('');
    try {
      await aiApi.admin.updatePreview(e.id, {
        entry: draft.entry.trim(),
        duration: draft.duration.trim(),
        crowd: draft.crowd.trim(),
        talk: draft.talk.trim(),
      });
      onSaved(`‘${e.title}’ 미리보기를 고쳤어요. 감사 로그에 남았어요.`);
      notifyDataChanged();
    } catch (err) {
      if (handleUnauthorized(err)) return;
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section aria-labelledby="ai-title">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 id="ai-title" className="text-card-title font-extrabold text-ink">
          AI 미리보기
        </h3>
        <Tag tone={status.tone}>{status.label}</Tag>
      </div>
      <p className="mt-0.5 text-caption font-medium text-muted">
        {p.model} · {formatDateTime(p.generatedAt)}
        {p.editedAt ? ` · 수정 ${formatDateTime(p.editedAt)}` : ''}
      </p>
      <div className="mt-3 flex flex-col gap-3">
        {QUESTIONS.map((q) => {
          const id = `${baseId}-${q.key}`;
          const ev = p.evidence[q.key];
          return (
            <div key={q.key}>
              <label htmlFor={id} className="text-label font-bold text-sub">
                {q.label}
              </label>
              <textarea
                id={id}
                value={draft[q.key]}
                maxLength={200}
                rows={2}
                aria-describedby={ev ? `${id}-ev` : undefined}
                onChange={(ev2) => setDraft({ ...draft, [q.key]: ev2.target.value })}
                className="mt-1 w-full rounded-button-console border border-line bg-surface px-3 py-2 text-table text-ink"
              />
              {ev ? (
                <p id={`${id}-ev`} className="mt-0.5 text-caption font-medium text-sub">
                  근거: “{ev.quote}”
                </p>
              ) : (
                <p className="mt-0.5 text-caption font-medium text-warn">근거 인용이 없어요.</p>
              )}
            </div>
          );
        })}
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <Button size="console" disabled={busy || !changed || empty} onClick={() => void save()}>
          {busy ? '저장 중…' : '고친 내용 저장'}
        </Button>
        <Button
          size="console"
          variant="outline"
          disabled={busy || !changed}
          onClick={() => setDraft({ entry: p.entry, duration: p.duration, crowd: p.crowd, talk: p.talk })}
        >
          되돌리기
        </Button>
      </div>
      <p className="mt-1 text-caption font-medium text-muted">글만 고쳐요. 원문 일시·장소·비용·포인트와 근거는 바뀌지 않아요.</p>
      {error ? (
        <p role="alert" className="mt-1 text-label text-danger">
          {error}
        </p>
      ) : null}
    </section>
  );
}

function RubricPanel({ e }: { e: AdminEventItem }) {
  return (
    <section aria-labelledby="rubric-title">
      <div className="flex items-center justify-between gap-2">
        <h3 id="rubric-title" className="text-card-title font-extrabold text-ink">
          부담도 루브릭
        </h3>
        <span className="whitespace-nowrap text-table font-bold tabular-nums text-ink">
          합계 {e.burdenScore ?? '—'} / 8
        </span>
      </div>
      {e.burdenRubric ? (
        <KVList className="mt-2">
          {RUBRIC.map((r) => (
            <KVRow key={r.key} label={r.label} value={`${e.burdenRubric?.[r.key] ?? 0} / 2`} nowrap />
          ))}
        </KVList>
      ) : (
        <p className="mt-2 text-table text-sub">루브릭이 아직 없어요.</p>
      )}
      <p className="mt-1 text-caption font-medium text-muted">부담도와 단계는 코드 규칙으로 계산해요(AI가 정하지 않아요).</p>
    </section>
  );
}

function DetailPanel({ e, onSaved }: { e: AdminEventItem; onSaved: (text: string) => void }) {
  return (
    <Card as="section" padding="console" aria-label={`${e.title} 상세`} className="flex flex-col gap-6">
      <div>
        <div className="flex flex-wrap gap-1.5">
          <Tag tone={STATUS[e.status].tone}>{STATUS[e.status].label}</Tag>
          <Tag tone="neutral">{stageLabels[e.stage] ?? `${e.stage}단계`}</Tag>
          <Tag tone="neutral">{KIND[e.kind] ?? e.kind}</Tag>
          {e.createdByAgent ? <Tag tone="blue">AI 수집</Tag> : null}
        </div>
        <h2 className="mt-2 text-section font-extrabold text-ink">{e.title}</h2>
        {e.status === 'pending_approval' ? (
          <Notice tone="ai" title="게시 승인 대기" className="mt-2">
            게시 여부는 승인함에서 결정해요. 승인되면 미리보기 초안도 함께 반영돼요.{' '}
            <Link href="/approvals" className="inline-flex min-h-11 items-center font-bold text-console-primary underline">
              승인함 열기
            </Link>
          </Notice>
        ) : null}
      </div>
      <RawPanel e={e} />
      <PreviewEditor e={e} onSaved={onSaved} />
      <RubricPanel e={e} />
    </Card>
  );
}

function Kpis({ data }: { data: AdminEventsResponse }) {
  const pending = data.items.filter((e) => e.status === 'pending_approval').length;
  const published = data.items.filter((e) => e.status === 'published').length;
  const { total, edited } = data.previewStats;
  return (
    <div className="grid gap-3.5 tablet:grid-cols-3">
      <KpiTile label="게시 중" value={published} unit="개" />
      <KpiTile label="승인 대기" value={pending} unit="개" caption="AI 수집 행사는 승인 후 게시" />
      <KpiTile
        label="미리보기 수정률"
        value={total === 0 ? '—' : `${Math.round((edited / total) * 100)}`}
        unit={total === 0 ? undefined : '%'}
        caption={`운영자 수정 ${formatNumber(edited)} / 전체 ${formatNumber(total)}`}
      />
    </div>
  );
}

export function EventsBoard() {
  const { data, error, reload } = useApi('admin-events', () => aiApi.admin.events());
  const [filter, setFilter] = useState<Filter>('all');
  const [selected, setSelected] = useState<string | null>(null);
  const [result, setResult] = useState('');

  if (!data) {
    if (error) return <ErrorState description={errorMessage(error)} onRetry={reload} size="console" />;
    return (
      <div aria-busy="true" className="grid gap-3.5">
        <Spinner className="sr-only" />
        <Skeleton shape="card" />
        <Skeleton shape="card" className="h-80" />
      </div>
    );
  }
  if (data.items.length === 0) {
    return (
      <EmptyState
        title="아직 등록된 행사가 없어요."
        description="수집 에이전트가 공지를 찾으면 승인함에 게시 제안이 올라와요."
        action={
          <Link href="/approvals" className={buttonClassName({ size: 'console', variant: 'outline' })}>
            승인함 보기
          </Link>
        }
      />
    );
  }

  const rows = data.items.filter((e) => matches(e, filter));
  const current = data.items.find((e) => e.id === selected) ?? rows[0] ?? null;

  return (
    <div className="flex flex-col gap-4">
      <Kpis data={data} />
      <Segmented
        label="행사 상태"
        value={filter}
        onChange={(v) => {
          setFilter(v);
          setResult('');
        }}
        options={[
          { value: 'all', label: `전체 ${data.items.length}` },
          { value: 'pending', label: '승인 대기' },
          { value: 'published', label: '게시됨' },
          { value: 'other', label: '마감·반려' },
        ]}
      />
      <p role="status" className="min-h-6 text-label font-bold text-console-primary">
        {result}
      </p>
      <div className="grid items-start gap-4 desktop:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        <DataTable
          caption="행사 목록"
          rows={rows}
          getRowKey={(e) => e.id}
          selectedKey={current?.id}
          emptyText="이 상태의 행사가 없어요."
          columns={[
            {
              key: 'title',
              header: '행사',
              cell: (e) => (
                <button
                  type="button"
                  aria-pressed={current?.id === e.id}
                  onClick={() => {
                    setSelected(e.id);
                    setResult('');
                  }}
                  className="min-h-11 text-left font-bold text-ink underline-offset-2 hover:underline"
                >
                  {e.title}
                </button>
              ),
            },
            { key: 'stage', header: '단계', cell: (e) => <span className="whitespace-nowrap">{stageLabels[e.stage] ?? e.stage}</span> },
            { key: 'when', header: '일시', cell: (e) => <span className="whitespace-nowrap">{when(e)}</span> },
            { key: 'cost', header: '비용', numeric: true, cell: (e) => won(e.costWon) },
            { key: 'burden', header: '부담도', numeric: true, cell: (e) => (e.burdenScore ?? '—') },
            { key: 'status', header: '상태', cell: (e) => <Tag tone={STATUS[e.status].tone}>{STATUS[e.status].label}</Tag> },
            {
              key: 'preview',
              header: '미리보기',
              cell: (e) =>
                e.preview ? (
                  <Tag tone={PREVIEW_STATUS[e.preview.status]?.tone ?? 'neutral'}>{PREVIEW_STATUS[e.preview.status]?.label ?? e.preview.status}</Tag>
                ) : (
                  <span className="text-sub">없음</span>
                ),
            },
          ]}
        />
        {current ? (
          <DetailPanel
            key={current.id}
            e={current}
            onSaved={(text) => {
              setResult(text);
              reload();
            }}
          />
        ) : null}
      </div>
    </div>
  );
}
