'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Button, Card, ErrorState, KpiTile, Skeleton, Spinner, buttonClassName, formatNumber } from '@youp/ui';
import { api, errorMessage, useApi } from '@/lib/api';
import { UNDER_FIVE, formatDay } from '@/lib/format';
import { PageHeader } from '@/components/PageHeader';
import { useLiveChanges } from './useLiveChanges';

/** 실시간이 끊겼을 때의 안전망. 실시간이 붙어 있어도 놓친 변경을 메우려고 계속 돈다. */
const REFRESH_MS = 30_000;
const LIVE_BADGE_MS = 5_000;

interface BarRow {
  key: string;
  label: string;
  value: number | null;
}

/** 값 글자를 함께 쓰는 가로 막대. null(5명 미만)은 막대 없이 글자만. */
function BarList({ rows, caption, unit }: { rows: BarRow[]; caption: string; unit: string }) {
  const max = Math.max(1, ...rows.map((r) => r.value ?? 0));
  if (rows.length === 0) return <p className="py-6 text-center text-table text-sub">아직 집계할 기록이 없어요.</p>;
  return (
    <ul aria-label={caption} className="flex flex-col gap-3">
      {rows.map((row) => (
        <li key={row.key} className="grid grid-cols-[auto_1fr_auto] items-center gap-3">
          <span className="w-16 whitespace-nowrap text-table font-bold text-sub">{row.label}</span>
          <span className="h-3 overflow-hidden rounded-tag bg-divider" aria-hidden="true">
            {row.value !== null ? (
              <span className="block h-full rounded-tag bg-chart-1" style={{ width: `${(row.value / max) * 100}%` }} />
            ) : null}
          </span>
          <span className="whitespace-nowrap text-table font-bold tabular-nums text-ink">
            {row.value === null ? UNDER_FIVE : `${formatNumber(row.value)}${unit}`}
          </span>
        </li>
      ))}
    </ul>
  );
}

export function Overview() {
  const { data, error, loading, reload } = useApi('overview', () => api.admin.overview(), { intervalMs: REFRESH_MS });
  // 인증·승인함·보류가 바뀌면 바로 다시 읽는다 (명세 11: 앱 인증 → 콘솔 숫자 5초 안)
  const live = useLiveChanges(data?.orgId, reload);

  // 오늘 인증 수가 늘면 ‘방금 +N’을 5초 보인다.
  const prevCheckins = useRef<number | null>(null);
  const [liveDelta, setLiveDelta] = useState(0);
  useEffect(() => {
    if (!data) return;
    const prev = prevCheckins.current;
    prevCheckins.current = data.checkinsToday;
    if (prev === null || data.checkinsToday <= prev) return;
    setLiveDelta(data.checkinsToday - prev);
    const timer = window.setTimeout(() => setLiveDelta(0), LIVE_BADGE_MS);
    return () => window.clearTimeout(timer);
  }, [data]);

  const header = (
    <PageHeader
      title="현황"
      description={
        data
          ? `${formatDay(data.today)} 기준 · ${live === 'live' ? '실시간으로 반영돼요' : live === 'connecting' ? '실시간 연결 중이에요' : '30초마다 새로 고쳐요'}`
          : '기관 참여 집계'
      }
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
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} shape="card" />
            ))}
          </div>
        )}
      </>
    );
  }

  const weeks: BarRow[] = data.weeklyParticipants.map((w) => ({
    key: w.week,
    label: `${formatDay(w.week)} 주`,
    value: w.participants,
  }));
  const stages: BarRow[] = data.stageCheckins.map((s) => ({ key: String(s.stage), label: `${s.stage}단계`, value: s.checkins }));
  const lastWeek = data.weeklyParticipants.at(-1);

  return (
    <>
      {header}
      {error ? (
        <p role="status" className="mb-4 rounded-notice bg-warn-soft px-4 py-3 text-label text-warn">
          최신 값을 불러오지 못해 이전 값을 보여 주고 있어요. {errorMessage(error)}
        </p>
      ) : null}

      <section aria-label="주요 지표" className="grid gap-3.5 tablet:grid-cols-2 desktop:grid-cols-4">
        <KpiTile
          label="오늘 인증"
          value={data.checkinsToday}
          unit="건"
          caption="QR 인증 완료 수"
          live={liveDelta > 0}
          liveLabel={`방금 +${liveDelta}`}
        />
        <KpiTile
          label="이번 주 참여자"
          value={lastWeek ? (lastWeek.participants ?? UNDER_FIVE) : '—'}
          unit={lastWeek?.participants != null ? '명' : undefined}
          caption="5명 미만은 숫자를 숨겨요"
        />
        <KpiTile label="승인 대기" value={data.pendingProposals} unit="건" caption="AI 제안" />
        <KpiTile label="보류 대기" value={data.pendingHolds} unit="건" caption="적립 확인이 필요한 인증" />
      </section>

      <div className="mt-3.5 grid gap-3.5 tablet:grid-cols-2">
        <Card as="section" padding="console" aria-labelledby="weekly-title">
          <h2 id="weekly-title" className="mb-4 text-section font-bold">
            주간 참여자
          </h2>
          <BarList rows={weeks} caption="주간 참여자 수" unit="명" />
        </Card>
        <Card as="section" padding="console" aria-labelledby="stage-title">
          <h2 id="stage-title" className="mb-4 text-section font-bold">
            단계별 인증
          </h2>
          <BarList rows={stages} caption="단계별 인증 수" unit="건" />
        </Card>
      </div>

      {data.pendingProposals + data.pendingHolds > 0 ? (
        <Card padding="console" className="mt-3.5 flex flex-wrap items-center justify-between gap-3">
          <p className="text-body font-bold">
            처리할 항목이 <span className="whitespace-nowrap tabular-nums">{formatNumber(data.pendingProposals + data.pendingHolds)}건</span>{' '}
            있어요.
          </p>
          <Link href="/approvals" className={buttonClassName({ variant: 'primary', size: 'console' })}>
            승인함 열기
          </Link>
        </Card>
      ) : null}
    </>
  );
}
