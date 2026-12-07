'use client';

import type { DismissReason, RecommendWhyResponse } from '@youp/core/contracts/ai';
import { stageLabels } from '@youp/core';
import { Card, Chip, EmptyState, KVList, KVRow, Notice, Skeleton, Spinner, TopBar, buttonClassName, cx } from '@youp/ui';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { StageTag } from '@/components/EventCard';
import { ApiErrorState } from '@/components/StatusViews';
import { aiApi } from '@/lib/api-ai';
import { errorText } from '@/lib/errors';
import { handleAuthError } from '@/lib/session';
import { useApi } from '@/lib/useApi';
import { useBack } from '@/lib/useBack';

const DISMISS_OPTIONS: ReadonlyArray<{ value: DismissReason; label: string }> = [
  { value: 'far', label: '너무 멀어요' },
  { value: 'not_interested', label: '관심 없어요' },
  { value: 'time', label: '시간이 안 맞아요' },
  { value: 'burden', label: '부담돼요' },
];

/** 단계 위치: 0~3단계 중 지금 내 단계와 이 활동의 단계 */
function StepPills({ current, event }: RecommendWhyResponse['stage']) {
  return (
    <ol aria-label="단계 위치" className="mt-2 grid grid-cols-4 gap-1.5">
      {[0, 1, 2, 3].map((s) => {
        const isEvent = s === event;
        const isMine = s === current;
        return (
          <li
            key={s}
            aria-current={isEvent ? 'step' : undefined}
            className={cx(
              'flex min-h-11 flex-col items-center justify-center rounded-pill border px-2 text-caption font-bold',
              isEvent ? 'border-primary bg-primary text-surface' : isMine ? 'border-app-primary-soft bg-app-primary-soft text-app-primary' : 'border-line bg-surface text-sub',
            )}
          >
            <span>{stageLabels[s] ?? `${s}단계`}</span>
            {isEvent || isMine ? <span className="text-tag">{isEvent ? (isMine ? '지금 · 이 활동' : '이 활동') : '지금'}</span> : null}
          </li>
        );
      })}
    </ol>
  );
}

function DismissChips({ eventId }: { eventId: string }) {
  const [sent, setSent] = useState<DismissReason | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function send(reason: DismissReason) {
    setBusy(true);
    setError('');
    try {
      await aiApi.dismiss({ eventId, reason });
      setSent(reason);
    } catch (err) {
      handleAuthError(err);
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section aria-labelledby="dismiss-title" className="mt-6">
      <h3 id="dismiss-title" className="text-card-title font-extrabold text-ink">
        이 추천이 맞지 않나요?
      </h3>
      <p className="mt-0.5 text-caption font-medium text-sub">고르면 다음 추천부터 이 활동을 빼 둘게요.</p>
      <div className="mt-2 flex flex-wrap gap-2">
        {DISMISS_OPTIONS.map((o) => (
          <Chip key={o.value} on={sent === o.value} disabled={busy || sent !== null} onClick={() => void send(o.value)}>
            {o.label}
          </Chip>
        ))}
      </div>
      <p role="status" className="mt-2 min-h-6 text-label font-bold text-app-primary">
        {sent ? '알려 줘서 고마워요. 다음 추천에서 빼 둘게요.' : ''}
      </p>
      {error ? (
        <p role="alert" className="text-label font-medium text-danger">
          {error}
        </p>
      ) : null}
      {sent ? (
        <Link href="/today" className={buttonClassName({ variant: 'outline', block: true, className: 'mt-2' })}>
          오늘의 할 일로 돌아가기
        </Link>
      ) : null}
    </section>
  );
}

function WhyBody({ data }: { data: RecommendWhyResponse }) {
  return (
    <>
      <Card as="section" aria-labelledby="why-event" className="mt-3">
        <StageTag stage={data.event.stage} />
        <h2 id="why-event" className="mt-2 text-section font-extrabold text-ink">
          {data.event.title}
        </h2>
        <Link href={`/event?id=${encodeURIComponent(data.event.id)}`} className="mt-1 inline-flex min-h-11 items-center text-label font-bold text-primary">
          현장 미리보기 보기
        </Link>
      </Card>

      <Notice tone="mint" title="이유 한 줄" className="mt-3">
        {data.reason}
      </Notice>

      <section aria-labelledby="facts-title" className="mt-6">
        <h3 id="facts-title" className="text-card-title font-extrabold text-ink">
          이렇게 골랐어요
        </h3>
        <p className="mt-0.5 text-caption font-medium text-sub">내 설정과 기록에서 그대로 가져온 값이에요.</p>
        <KVList className="mt-2">
          {data.facts.map((f) => (
            <KVRow key={f.key} label={f.label} value={f.value} />
          ))}
        </KVList>
      </section>

      <section aria-labelledby="stage-title" className="mt-6">
        <h3 id="stage-title" className="text-card-title font-extrabold text-ink">
          단계 위치
        </h3>
        <StepPills current={data.stage.current} event={data.stage.event} />
      </section>

      <DismissChips eventId={data.event.id} />
    </>
  );
}

/** 추천 이유 보기(/today/why?id=). 근거 값은 코드가 만든 사실만, LLM 문장은 ‘이유 한 줄’에만. */
export function WhyScreen() {
  const id = useSearchParams().get('id');
  const back = useBack('/today');
  const { data, error, loading, reload } = useApi(id ? () => aiApi.why(id) : null, [id]);

  return (
    <main className="px-5">
      <TopBar title="추천 이유" onBack={back} />
      {!id ? (
        <EmptyState
          title="추천을 찾지 못했어요"
          action={
            <Link href="/today" className={buttonClassName({})}>
              오늘의 할 일 보기
            </Link>
          }
        />
      ) : loading ? (
        <div aria-busy="true" className="mt-3 flex flex-col gap-3">
          <Spinner />
          <Skeleton shape="card" />
          <Skeleton shape="card" className="h-48" />
        </div>
      ) : error || !data ? (
        <ApiErrorState error={error} onRetry={reload} />
      ) : (
        <WhyBody data={data} />
      )}
    </main>
  );
}
