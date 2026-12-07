'use client';

import type { AdminReportResponse, ReportMeasure } from '@youp/core/contracts/rewards';
import { Button, Card, DataTable, ErrorState, KpiTile, Notice, Segmented, Skeleton, Spinner, formatNumber } from '@youp/ui';
import { Printer, Send } from 'lucide-react';
import { useState } from 'react';
import { PageHeader } from '@/components/PageHeader';
import { errorMessage, useApi } from '@/lib/api';
import { HIDDEN, kValue, rewardsApi } from '@/lib/api-rewards';
import { formatDateTime } from '@/lib/format';

/** 인쇄(‘PDF로 저장’)할 때 사이드바·조작 버튼을 숨기고 흰 바탕 한 장 흐름으로 */
const PRINT_CSS = `@media print {
  nav[aria-label="콘솔 메뉴"] { display: none !important; }
  body, body > div, main { background: var(--yp-surface) !important; padding: 0 !important; }
  .yp-report section, .yp-report li { break-inside: avoid; }
  @page { margin: 14mm; }
}`;

function seoulMonth(offset: number): string {
  const now = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit' }).format(new Date());
  const [y = 1970, m = 1] = now.split('-').map(Number);
  const d = new Date(Date.UTC(y, m - 1 + offset, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
}

function monthLabel(month: string): string {
  const [y, m] = month.split('-');
  return `${Number(y)}년 ${Number(m)}월`;
}

function rateText(m: ReportMeasure): string {
  return m.ratePct === null ? HIDDEN : `${m.ratePct}`;
}

function measureCaption(m: ReportMeasure, extra?: string): string {
  if (m.ratePct === null) return m.unavailableReason ?? '계산할 수 없어요.';
  const base = m.numerator !== null && m.denominator !== null ? `${formatNumber(m.denominator)}명 중 ${formatNumber(m.numerator)}명` : '';
  return [extra, base].filter(Boolean).join(' · ');
}

function Funnel({ rows }: { rows: AdminReportResponse['funnel'] }) {
  const max = Math.max(1, ...rows.map((r) => r.users ?? 0));
  return (
    <ol aria-label="참여 흐름" className="flex flex-col gap-3">
      {rows.map((row, i) => (
        <li key={row.key} className="grid grid-cols-[auto_1fr_auto] items-center gap-3">
          <span className="w-36 text-table font-bold text-sub">
            {i + 1}. {row.label}
          </span>
          <span className="h-3 overflow-hidden rounded-tag bg-divider" aria-hidden="true">
            {row.users !== null ? <span className="block h-full rounded-tag bg-chart-1" style={{ width: `${(row.users / max) * 100}%` }} /> : null}
          </span>
          <span className="whitespace-nowrap text-table font-bold tabular-nums text-ink">{kValue(row.users, (n) => `${formatNumber(n)}명`)}</span>
        </li>
      ))}
    </ol>
  );
}

/** 성과 리포트 (/reports). 숫자는 집계 결과 그대로, 초안 문장은 코드가 숫자로 만든 사실 문장. */
export function ReportView() {
  const months = [0, -1, -2].map(seoulMonth);
  const [month, setMonth] = useState(months[0] ?? '');
  const { data, error, loading, reload } = useApi(`report-${month}`, () => rewardsApi.admin.report(month));
  const [confirming, setConfirming] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<unknown>(null);

  const changeMonth = (next: string) => {
    setMonth(next);
    setConfirming(false);
    setSubmitError(null);
  };

  /** 명세 12 수용 기준 2: L2 승인 기록을 남긴 뒤 인쇄(PDF) 창을 연다 */
  const submit = async () => {
    setSubmitting(true);
    setSubmitError(null);
    try {
      await rewardsApi.admin.submitReport(month);
      setConfirming(false);
      reload();
      window.print();
    } catch (e) {
      setSubmitError(e);
    } finally {
      setSubmitting(false);
    }
  };

  const controls = (
    <div className="flex flex-wrap items-center gap-2 print:hidden">
      <Segmented label="리포트 달" value={month} onChange={changeMonth} options={months.map((m) => ({ value: m, label: monthLabel(m) }))} />
      <Button size="console" variant="outline" icon={<Printer size={18} aria-hidden="true" />} disabled={!data || loading} onClick={() => window.print()}>
        인쇄 · PDF로 저장
      </Button>
      <Button
        size="console"
        variant="navy"
        icon={<Send size={18} aria-hidden="true" />}
        disabled={!data || loading || confirming}
        onClick={() => setConfirming(true)}
      >
        승인하고 기관에 제출
      </Button>
    </div>
  );

  const submitPanel = confirming ? (
    <div role="group" aria-label="제출 확인" className="mb-3.5 rounded-notice border border-line bg-surface px-4 py-3 print:hidden">
      <p className="text-label font-bold">{monthLabel(month)} 리포트를 승인하고 기관에 제출할까요? L2 승인으로 감사 로그에 남고, PDF 저장 창이 열려요.</p>
      {submitError ? (
        <p role="alert" className="mt-1 text-caption text-danger">
          {errorMessage(submitError)}
        </p>
      ) : null}
      <div className="mt-3 flex gap-2">
        <Button size="console" variant="primary" disabled={submitting} onClick={() => void submit()}>
          {submitting ? '처리 중…' : '승인하고 제출'}
        </Button>
        <Button size="console" variant="outline" disabled={submitting} onClick={() => setConfirming(false)}>
          취소
        </Button>
      </div>
    </div>
  ) : null;

  return (
    <div className="yp-report">
      <style>{PRINT_CSS}</style>
      <PageHeader
        title="성과 리포트"
        description={data ? `${data.orgName} · ${monthLabel(data.month)} · ${formatDateTime(data.generatedAt)} 기준` : '측정 ①②③ · 참여 흐름 · 단계별 참여'}
        right={controls}
      />
      {submitPanel}
      {data?.submittedAt ? (
        <p role="status" className="mb-3.5 text-label font-bold text-primary">
          {formatDateTime(data.submittedAt)}에 승인하고 기관에 제출했어요.
        </p>
      ) : null}

      {!data ? (
        error ? (
          <Card padding="console">
            <ErrorState description={errorMessage(error)} onRetry={reload} size="console" />
          </Card>
        ) : (
          <div aria-busy="true" className="grid gap-3.5 tablet:grid-cols-3">
            <Spinner className="sr-only" />
            <Skeleton shape="card" />
            <Skeleton shape="card" />
            <Skeleton shape="card" />
          </div>
        )
      ) : (
        <>
          <section aria-label="측정 지표" className="grid gap-3.5 tablet:grid-cols-3">
            <KpiTile
              label="① 30일 안 첫 참여"
              value={rateText(data.measures.firstWithin30d)}
              unit={data.measures.firstWithin30d.ratePct === null ? undefined : '%'}
              caption={measureCaption(data.measures.firstWithin30d, `목표 ${data.measures.firstWithin30d.targetPct}%`)}
            />
            <KpiTile
              label="② 다음 단계로 간 비율"
              value={rateText(data.measures.nextStage)}
              unit={data.measures.nextStage.ratePct === null ? undefined : '%'}
              caption={measureCaption(data.measures.nextStage)}
            />
            <KpiTile label="③ 보상 끝난 뒤 이어진 참여" value={rateText(data.measures.afterReward)} caption={measureCaption(data.measures.afterReward)} />
          </section>

          <div className="mt-3.5 grid gap-3.5 desktop:grid-cols-2">
            <Card as="section" padding="console" aria-labelledby="funnel-title">
              <h2 id="funnel-title" className="text-section font-extrabold">
                참여 흐름 ({monthLabel(data.month)} 가입자)
              </h2>
              <p className="mb-4 text-label text-sub">가입 → 첫 참여 → 다른 날 다시 참여 → 첫 참여보다 높은 단계</p>
              <Funnel rows={data.funnel} />
            </Card>

            <Card as="section" padding="console" aria-labelledby="stage-title">
              <h2 id="stage-title" className="mb-3 text-section font-extrabold">
                단계별 참여
              </h2>
              <DataTable
                caption="단계별 참여자와 인증 수"
                rows={data.stages}
                getRowKey={(s) => String(s.stage)}
                columns={[
                  { key: 'stage', header: '단계', cell: (s) => <span className="font-bold">{s.stage}단계</span> },
                  { key: 'people', header: '참여자', numeric: true, cell: (s) => kValue(s.participants, (n) => `${formatNumber(n)}명`) },
                  { key: 'checkins', header: '인증', numeric: true, cell: (s) => kValue(s.checkins, (n) => `${formatNumber(n)}건`) },
                ]}
              />
              <p className="mt-3 text-table text-ink">
                포인트: 적립 <span className="font-bold tabular-nums">{kValue(data.points.earned, (n) => `${formatNumber(n)}P`)}</span> · 쿠폰 사용{' '}
                <span className="font-bold tabular-nums">{kValue(data.points.redeemed, (n) => `${formatNumber(n)}P`)}</span>
              </p>
            </Card>
          </div>

          <Card as="section" padding="console" className="mt-3.5" aria-labelledby="draft-title">
            <h2 id="draft-title" className="text-section font-extrabold">
              요약 초안
            </h2>
            <p className="mb-3 text-label text-sub">위 숫자로 만든 사실 문장이에요(AI가 쓴 문장 아님). 기관 제출은 ‘승인하고 기관에 제출’(L2 승인)로 해요.</p>
            <ul className="flex list-disc flex-col gap-1.5 pl-5 text-body text-ink tablet:text-body-lg">
              {data.draft.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          </Card>

          <Notice className="mt-3.5" title="측정 기준">
            <ul className="flex flex-col gap-1">
              <li>① {data.measures.firstWithin30d.definition}</li>
              <li>② {data.measures.nextStage.definition}</li>
              <li>③ {data.measures.afterReward.definition}</li>
              <li>{HIDDEN}: 5명 미만이라 숨긴 값이에요. 이름·연락처·개인 기록은 리포트에 들어가지 않아요.</li>
            </ul>
          </Notice>
        </>
      )}
    </div>
  );
}
