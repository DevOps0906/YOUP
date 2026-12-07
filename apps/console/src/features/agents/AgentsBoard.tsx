'use client';

import type { AdminAgentsResponse, AgentRun } from '@youp/core/contracts/ai';
import { Card, DataTable, ErrorState, KpiTile, Notice, Skeleton, Spinner, Tag, type TagTone, formatNumber } from '@youp/ui';
import { errorMessage, useApi } from '@/lib/api';
import { aiApi } from '@/lib/api-ai';
import { formatDateTime } from '@/lib/format';

const REFRESH_MS = 60_000;

const TIER: Record<string, string> = { none: '모델 없음', small: '소형', large: '상위', rules: '규칙' };

const LEVELS: ReadonlyArray<{ level: 'L0' | 'L1' | 'L2' | 'L3'; title: string; tone: TagTone }> = [
  { level: 'L0', title: '바로 실행 (조회·요약)', tone: 'neutral' },
  { level: 'L1', title: '실행 후 보고', tone: 'blue' },
  { level: 'L2', title: '승인 후 실행', tone: 'warn' },
  { level: 'L3', title: '제안만 (사람이 실행)', tone: 'danger' },
];

const ACTION: Record<string, string> = {
  'recommendations.generate': '추천 만들기',
  'feedback.summarize': '소감 요약',
  'event_sources.store': '공지 원문 저장',
  'points.hold': '적립 보류',
  'events.publish': '행사·미리보기 게시',
  'campaign.run': '캠페인 실행',
  'report.submit': '리포트 제출',
  'rec_policy.change': '추천 정책 변경',
  'point_rules.change': '포인트 규칙 변경',
  'budget.change': '예산 변경',
};

function RunStatus({ run }: { run: AgentRun | null }) {
  if (!run) return <span className="text-sub">기록 없음</span>;
  const tone: TagTone = run.status === 'ok' ? 'mint' : run.status === 'error' ? 'danger' : 'blue';
  const label = run.status === 'ok' ? '정상' : run.status === 'error' ? '실패' : '실행 중';
  return (
    <span className="inline-flex items-center gap-2 whitespace-nowrap">
      <Tag tone={tone}>{label}</Tag>
      {formatDateTime(run.startedAt)}
    </span>
  );
}

function Kpis({ data }: { data: AdminAgentsResponse }) {
  const runs = data.agents.reduce((s, a) => s + a.monthRuns, 0);
  const ratio = data.budgetWon ? Math.min(100, Math.round((data.monthCostWon / data.budgetWon) * 100)) : null;
  return (
    <div className="grid gap-3.5 tablet:grid-cols-2 desktop:grid-cols-4">
      <KpiTile label="이번 달 LLM 비용" value={data.monthCostWon} unit="원" caption={`${data.month} · 실행 기록 합계`} />
      <KpiTile
        label="월 상한"
        value={data.budgetWon ?? '없음'}
        unit={data.budgetWon ? '원' : undefined}
        caption={ratio === null ? 'LLM_MONTHLY_BUDGET_KRW 미설정' : `${ratio}% 사용`}
      />
      <KpiTile label="이번 달 실행" value={runs} unit="회" />
      <KpiTile
        label="상위 모델"
        value={data.overBudget ? '중단' : '사용 중'}
        caption={data.overBudget ? '상한을 넘어 규칙 기반으로 대체 중' : '상한을 넘으면 규칙 기반으로 대체'}
      />
    </div>
  );
}

function PermissionList({ data }: { data: AdminAgentsResponse }) {
  const names = new Map(data.agents.map((a) => [a.code, a.name]));
  const all = data.agents.flatMap((a) => a.permissions.map((p) => ({ ...p, agent: a.code })));
  return (
    <Card as="section" padding="console" aria-labelledby="perm-title">
      <h2 id="perm-title" className="text-section font-extrabold text-ink">
        권한 등급
      </h2>
      <p className="mt-0.5 text-caption font-medium text-sub">권한 표에 없는 동작은 실행하지 않아요. 모든 실행은 감사 로그에 남아요.</p>
      <ul className="mt-3 grid gap-3 tablet:grid-cols-2">
        {LEVELS.map((l) => {
          const rows = all.filter((p) => p.level === l.level);
          return (
            <li key={l.level} className="rounded-notice border border-line px-4 py-3">
              <p className="flex items-center gap-2 text-table font-bold text-ink">
                <Tag tone={l.tone}>{l.level}</Tag>
                {l.title}
              </p>
              {rows.length ? (
                <ul className="mt-2 flex flex-col gap-1 text-table text-sub">
                  {rows.map((p) => (
                    <li key={`${p.agent}:${p.action}`}>
                      {ACTION[p.action] ?? p.action} <span className="text-muted">· {names.get(p.agent) ?? p.agent}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-2 text-table text-muted">없음</p>
              )}
            </li>
          );
        })}
      </ul>
    </Card>
  );
}

export function AgentsBoard() {
  const { data, error, reload } = useApi('admin-agents', () => aiApi.admin.agents(), { intervalMs: REFRESH_MS });

  if (!data) {
    if (error) return <ErrorState description={errorMessage(error)} onRetry={reload} size="console" />;
    return (
      <div aria-busy="true" className="grid gap-3.5">
        <Spinner className="sr-only" />
        <Skeleton shape="card" />
        <Skeleton shape="card" className="h-64" />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      <Kpis data={data} />
      {data.overBudget ? (
        <Notice tone="warn" title="월 비용 상한 도달">
          이번 달 LLM 비용이 상한에 닿아 미리보기·추천은 규칙 기반으로 만들고 있어요.
        </Notice>
      ) : null}

      <section aria-labelledby="agents-title" className="flex flex-col gap-2">
        <h2 id="agents-title" className="text-section font-extrabold text-ink">
          에이전트
        </h2>
        <DataTable
          caption="에이전트 목록"
          rows={data.agents}
          getRowKey={(a) => a.code}
          columns={[
            { key: 'name', header: '에이전트', cell: (a) => <span className="whitespace-nowrap font-bold">{a.name}</span> },
            { key: 'tier', header: '모델', cell: (a) => <span className="whitespace-nowrap">{TIER[a.modelTier] ?? a.modelTier}</span> },
            { key: 'schedule', header: '주기', cell: (a) => <span className="whitespace-nowrap">{a.schedule}</span> },
            { key: 'last', header: '마지막 실행', cell: (a) => <RunStatus run={a.lastRun} /> },
            { key: 'runs', header: '이번 달 실행', numeric: true, cell: (a) => `${formatNumber(a.monthRuns)}회` },
            { key: 'cost', header: '이번 달 비용', numeric: true, cell: (a) => `${formatNumber(a.monthCostWon)}원` },
          ]}
        />
      </section>

      <section aria-labelledby="runs-title" className="flex flex-col gap-2">
        <h2 id="runs-title" className="text-section font-extrabold text-ink">
          최근 실행
        </h2>
        <DataTable
          caption="최근 실행 20건"
          rows={data.recentRuns}
          getRowKey={(r) => String(r.id)}
          emptyText="아직 실행 기록이 없어요."
          columns={[
            { key: 'at', header: '시작', cell: (r) => <span className="whitespace-nowrap">{formatDateTime(r.startedAt)}</span> },
            { key: 'agent', header: '에이전트', cell: (r) => <span className="whitespace-nowrap">{data.agents.find((a) => a.code === r.agentCode)?.name ?? r.agentCode}</span> },
            { key: 'status', header: '상태', cell: (r) => <RunStatus run={r} /> },
            { key: 'tokens', header: '토큰(입·출)', numeric: true, cell: (r) => `${formatNumber(r.tokensIn)} · ${formatNumber(r.tokensOut)}` },
            { key: 'cost', header: '비용', numeric: true, cell: (r) => `${formatNumber(r.costWon)}원` },
            { key: 'summary', header: '요약', cell: (r) => r.summary ?? '—' },
          ]}
        />
      </section>

      <PermissionList data={data} />
    </div>
  );
}
