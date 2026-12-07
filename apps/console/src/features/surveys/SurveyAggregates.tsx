'use client';

import type { AdminSurveysResponse } from '@youp/core/contracts/survey';
import { Button, Card, DataTable, ErrorState, KpiTile, Skeleton, Spinner, formatNumber } from '@youp/ui';
import { PageHeader } from '@/components/PageHeader';
import { errorMessage, useApi } from '@/lib/api';
import { surveyApi } from '@/lib/api-survey';

/** 5명 미만(집계 뷰 null)은 숫자 대신 이 표시 */
const HIDDEN = '—';

const AXIS_NAMES: Record<string, string> = { EI: '에너지 (E / I)', SN: '활동 방식 (S / N)', TF: '고르는 기준 (T / F)', JP: '계획 (J / P)' };

function count(value: number | null, unit = '명'): string {
  return value === null ? HIDDEN : `${formatNumber(value)}${unit}`;
}

function monthTitle(month: string): string {
  const m = Number(month.slice(5, 7));
  return m ? `${m}월` : '이번 달';
}

/** 두 글자 비교 막대. 둘 다 5명 이상일 때만 막대를 그리고, 값은 늘 글자로 함께 쓴다 */
function DualBar({ axis }: { axis: AdminSurveysResponse['mbtiAxes'][number] }) {
  const [a, b] = axis.letters;
  if (!a || !b) return null;
  const both = a.users !== null && b.users !== null && a.users + b.users > 0;
  const pct = both ? Math.round(((a.users ?? 0) / ((a.users ?? 0) + (b.users ?? 0))) * 100) : 50;
  return (
    <li>
      <p className="text-table font-bold text-sub">{AXIS_NAMES[axis.axis] ?? axis.axis}</p>
      <div className="mt-2 grid grid-cols-[4.5rem_1fr_4.5rem] items-center gap-3">
        <span className="whitespace-nowrap text-table font-bold tabular-nums text-ink">
          {a.letter} {count(a.users)}
        </span>
        <span className="flex h-3 overflow-hidden rounded-tag bg-divider" aria-hidden="true">
          {both ? (
            <>
              <span className="block h-full bg-chart-1" style={{ width: `${pct}%` }} />
              <span className="block h-full flex-1 bg-chart-2" />
            </>
          ) : null}
        </span>
        <span className="whitespace-nowrap text-right text-table font-bold tabular-nums text-ink">
          {count(b.users)} {b.letter}
        </span>
      </div>
    </li>
  );
}

function OptionBars({ options }: { options: AdminSurveysResponse['questions'][number]['options'] }) {
  const max = Math.max(1, ...options.map((o) => o.users ?? 0));
  return (
    <ul className="flex flex-col gap-2.5">
      {options.map((o) => (
        <li key={o.value} className="grid grid-cols-[minmax(0,9rem)_1fr_auto] items-center gap-3">
          <span className="truncate text-table font-bold text-sub" title={o.label}>
            {o.label}
          </span>
          <span className="h-3 overflow-hidden rounded-tag bg-divider" aria-hidden="true">
            {o.users !== null ? <span className="block h-full rounded-tag bg-chart-1" style={{ width: `${(o.users / max) * 100}%` }} /> : null}
          </span>
          <span className="whitespace-nowrap text-table font-bold tabular-nums text-ink">{count(o.users)}</span>
        </li>
      ))}
    </ul>
  );
}

interface StatusRow {
  key: string;
  prompt: string;
  label: string;
  users: number | null;
}

export function SurveyAggregates() {
  const { data, error, loading, reload } = useApi('admin-surveys', () => surveyApi.admin.surveys());

  const header = (
    <PageHeader
      title="설문 응답 집계"
      description="이름 없이 기관 전체로만 모아 봐요. 5명 미만인 칸은 ‘—’로 숨겨요."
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

  const life = data.questions.filter((q) => q.surveyCode === 'life');
  const statusRows: StatusRow[] = data.questions
    .filter((q) => q.surveyCode === 'status_check')
    .flatMap((q) => q.options.map((o) => ({ key: `${q.code}:${o.value}`, prompt: q.prompt, label: o.label, users: o.users })));
  const month = monthTitle(data.month);

  return (
    <>
      {header}
      {error ? (
        <p role="status" className="mb-4 rounded-notice bg-warn-soft px-4 py-3 text-label text-warn">
          최신 값을 불러오지 못해 이전 값을 보여 주고 있어요. {errorMessage(error)}
        </p>
      ) : null}

      <section aria-label="주요 지표" className="grid gap-3.5 tablet:grid-cols-2 desktop:grid-cols-4">
        <KpiTile label="MBTI 성향 테스트" value={data.totals.mbtiUsers ?? HIDDEN} unit={data.totals.mbtiUsers !== null ? '명' : undefined} caption="결과를 남긴 청년" />
        <KpiTile label="생활 설문 완료" value={data.totals.lifeCompleted ?? HIDDEN} unit={data.totals.lifeCompleted !== null ? '명' : undefined} caption="10문항 완료" />
        <KpiTile
          label={`${month} 상태 체크`}
          value={data.totals.statusCheckThisMonth ?? HIDDEN}
          unit={data.totals.statusCheckThisMonth !== null ? '명' : undefined}
          caption="월 1회 · 진단에 쓰지 않아요"
        />
        <KpiTile label="공개 기준" value={5} unit="명 이상" caption="미만인 칸은 ‘—’로 숨겨요" />
      </section>

      <div className="mt-3.5 grid gap-3.5 desktop:grid-cols-2">
        <Card as="section" padding="console" aria-labelledby="mbti-title">
          <h2 id="mbti-title" className="text-section font-bold">
            MBTI 성향 4축
          </h2>
          <p className="mt-1 text-caption text-sub">공식 MBTI® 검사가 아닌 여가 성향 12문항 결과예요.</p>
          <ul className="mt-4 flex flex-col gap-4" aria-label="축별 인원">
            {data.mbtiAxes.map((a) => (
              <DualBar key={a.axis} axis={a} />
            ))}
          </ul>
        </Card>
        <Card as="section" padding="console" aria-labelledby="status-title">
          <h2 id="status-title" className="mb-4 text-section font-bold">
            {month} 상태 체크
          </h2>
          <DataTable<StatusRow>
            caption={`${month} 상태 체크 응답`}
            rows={statusRows}
            getRowKey={(r) => r.key}
            emptyText="아직 집계할 응답이 없어요."
            columns={[
              { key: 'prompt', header: '문항', cell: (r) => r.prompt },
              { key: 'label', header: '답', cell: (r) => r.label },
              { key: 'users', header: '응답자', numeric: true, cell: (r) => count(r.users) },
            ]}
          />
        </Card>
      </div>

      <section aria-labelledby="life-title" className="mt-3.5">
        <h2 id="life-title" className="mb-3 text-section font-bold">
          생활 설문
        </h2>
        {life.length === 0 ? (
          <Card padding="console">
            <p className="py-6 text-center text-table text-sub">아직 집계할 기록이 없어요.</p>
          </Card>
        ) : (
          <div className="grid gap-3.5 tablet:grid-cols-2">
            {life.map((q) => (
              <Card key={q.code} as="article" padding="console" aria-label={q.prompt}>
                <h3 className="mb-3 text-body font-bold">{q.prompt}</h3>
                <OptionBars options={q.options} />
              </Card>
            ))}
          </div>
        )}
      </section>
    </>
  );
}
