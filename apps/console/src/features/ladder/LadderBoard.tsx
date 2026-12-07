'use client';

import type { AdminLadderResponse } from '@youp/core/contracts/journey';
import { Button, Card, DataTable, ErrorState, Notice, Skeleton, Spinner, Tag, formatNumber } from '@youp/ui';
import { Lock } from 'lucide-react';
import { useState } from 'react';
import { PageHeader } from '@/components/PageHeader';
import { errorMessage, useApi } from '@/lib/api';
import { journeyApi } from '@/lib/api-journey';
import { UNDER_FIVE } from '@/lib/format';

type Stage = AdminLadderResponse['stages'][number];
type Rule = AdminLadderResponse['rules'][number];

const STAGE_TONES = ['white', 'mint', 'warn', 'navy', 'navy'] as const;

function pointsText(s: Stage): string {
  if (s.pointsMin === null || s.pointsMax === null) return '—';
  return s.pointsMin === s.pointsMax ? `${formatNumber(s.pointsMin)}P` : `${formatNumber(s.pointsMin)}~${formatNumber(s.pointsMax)}P`;
}

/** 단계·사다리 설정 (콘솔 시안 4) — 읽기 전용. 변경은 ‘변경 제안하기’ 안내만. */
export function LadderBoard() {
  const { data, error, loading, reload } = useApi('ladder', () => journeyApi.admin.ladder());
  const [guideOpen, setGuideOpen] = useState(false);

  const header = (
    <PageHeader
      title="단계·사다리 설정"
      description="청년에게 권하는 단계와 단계 조정 규칙이에요. 화면에서 바로 바꿀 수 없어요."
      right={
        <Button variant="outline" size="console" onClick={() => setGuideOpen((v) => !v)} aria-expanded={guideOpen} aria-controls="ladder-guide">
          변경 제안하기
        </Button>
      }
    />
  );

  return (
    <>
      {header}
      <div id="ladder-guide" hidden={!guideOpen} className="mb-4">
        <Notice title="변경은 제안으로만" icon={<Lock size={18} strokeWidth={1.8} aria-hidden="true" />}>
          {data?.changeGuide ?? '단계 정의와 규칙은 관리자(L3) 승인을 거친 제안으로만 바뀌어요.'} 제안 작성 화면은 준비 중이에요. 지금은 담당 관리자에게 알려 주세요.
        </Notice>
      </div>

      {!data ? (
        error ? (
          <Card padding="console">
            <ErrorState description={errorMessage(error)} onRetry={reload} size="console" />
          </Card>
        ) : (
          <div aria-busy={loading} className="grid gap-3.5 tablet:grid-cols-2 desktop:grid-cols-5">
            <Spinner className="sr-only" />
            {[0, 1, 2, 3, 4].map((i) => (
              <Skeleton key={i} shape="card" />
            ))}
          </div>
        )
      ) : (
        <LadderBody data={data} />
      )}
    </>
  );
}

function LadderBody({ data }: { data: AdminLadderResponse }) {
  return (
    <>
      <section aria-label="단계 정의" className="grid gap-3.5 tablet:grid-cols-2 desktop:grid-cols-5">
        {data.stages.map((s) => (
          <Card key={s.stage} as="article" padding="console">
            <Tag tone={STAGE_TONES[s.stage] ?? 'neutral'}>{s.label}</Tag>
            <p className="mt-2 text-body font-bold text-ink">{s.description}</p>
            <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-table">
              <dt className="text-sub">참여 포인트</dt>
              <dd className="whitespace-nowrap font-bold tabular-nums text-ink">{pointsText(s)}</dd>
              <dt className="text-sub">지금 이 단계</dt>
              <dd className="whitespace-nowrap font-bold tabular-nums text-ink">{s.users === null ? UNDER_FIVE : `${formatNumber(s.users)}명`}</dd>
            </dl>
            {s.pointNote ? <p className="mt-2 text-caption text-sub">{s.pointNote}</p> : null}
          </Card>
        ))}
      </section>

      <Card as="section" padding="console" className="mt-3.5" aria-labelledby="ladder-rules-title">
        <h2 id="ladder-rules-title" className="mb-3 text-section font-bold">
          단계 조정 규칙
        </h2>
        <DataTable<Rule>
          caption="단계 조정 규칙"
          rows={data.rules}
          getRowKey={(r) => r.code}
          columns={[
            { key: 'label', header: '조건', cell: (r) => <span className="font-bold">{r.label}</span> },
            { key: 'desc', header: '하는 일', cell: (r) => r.description },
            { key: 'code', header: '규칙 코드', cell: (r) => <code className="text-caption text-sub">{r.code}</code> },
          ]}
        />
      </Card>

      <p className="mt-4 text-caption text-sub">
        단계별 인원은 {data.minGroupSize}명 미만이면 숫자를 숨겨요. 단계는 청년에게 권하기만 하고 강요하지 않아요. 교통비 보전 계산식은 기관 확정 후
        적용해요.
      </p>
    </>
  );
}
