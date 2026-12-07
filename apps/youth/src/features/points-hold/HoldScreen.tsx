'use client';

import type { HoldDetailResponse } from '@youp/core/contracts/checkin-code';
import { Button, Card, EmptyState, Hero, KVList, KVRow, Notice, Skeleton, Tag, TopBar, buttonClassName, formatNumber } from '@youp/ui';
import type { TagTone } from '@youp/ui';
import { Check, Clock } from 'lucide-react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { ListenButton } from '@/components/ListenButton';
import { ApiErrorState } from '@/components/StatusViews';
import { checkinApi } from '@/lib/api-checkin';
import { errorCode, errorText } from '@/lib/errors';
import { formatEventTime } from '@/lib/format';
import { handleAuthError } from '@/lib/session';
import { joinSentences } from '@/lib/speechText';
import { useApi } from '@/lib/useApi';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// 청년 화면에는 ‘부정’·‘의심’ 같은 말을 쓰지 않는다 (명세 07)
function statusView(h: HoldDetailResponse): { tag: string; tone: TagTone; title: string; body: string } {
  if (h.status === 'released') {
    return { tag: '적립됨', tone: 'mint', title: '포인트가 쌓였어요', body: '확인이 끝나서 포인트가 잔액에 더해졌어요.' };
  }
  if (h.status === 'kept') {
    return {
      tag: '적립 안 됨',
      tone: 'neutral',
      title: '이번 인증은 적립되지 않았어요',
      body: '참여 기록은 그대로 남아요. 궁금한 점은 활동을 연 기관에 물어봐 주세요.',
    };
  }
  if (h.appealedAt) {
    return { tag: '확인 요청함', tone: 'warn', title: '확인을 요청했어요', body: '담당자가 기록을 보고 있어요. 확인이 끝나면 포인트가 쌓여요.' };
  }
  return {
    tag: '확인 중',
    tone: 'warn',
    title: '적립을 확인하고 있어요',
    body: '참여 기록을 한 번 더 확인하고 있어요. 확인이 끝나면 포인트가 쌓여요.',
  };
}

/** 적립 확인 중 (/me/points/hold?id=). 금액·시각은 서버 값 그대로 보여 준다. */
export function HoldScreen() {
  const id = useSearchParams().get('id') ?? '';
  const valid = UUID_RE.test(id);
  const hold = useApi(valid ? () => checkinApi.hold(id) : null, [id]);
  const [sending, setSending] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const appeal = async () => {
    setSending(true);
    setMessage(null);
    try {
      await checkinApi.appealHold(id);
      hold.reload();
    } catch (err) {
      if (handleAuthError(err)) return;
      if (errorCode(err) === 'ALREADY_SUBMITTED') {
        setMessage('이미 확인을 요청했거나 확인이 끝났어요.');
        hold.reload();
      } else setMessage(errorText(err));
    } finally {
      setSending(false);
    }
  };

  const h = hold.data;
  const view = h ? statusView(h) : null;

  return (
    <main className="px-5">
      <TopBar title="적립 확인 중" backHref="/me/points" backLabel="포인트로" />

      {!valid ? (
        <EmptyState
          title="확인할 내역을 찾지 못했어요"
          description="포인트 화면에서 다시 골라 주세요."
          action={
            <Link href="/me/points" className={buttonClassName({})}>
              포인트 보러 가기
            </Link>
          }
        />
      ) : hold.loading && !h ? (
        <div aria-busy="true" className="mt-3 flex flex-col gap-3">
          <Skeleton shape="card" className="h-32" />
          <Skeleton shape="card" className="h-40" />
        </div>
      ) : hold.error && !h ? (
        <div className="mt-3">
          <ApiErrorState error={hold.error} onRetry={hold.reload} />
        </div>
      ) : h && view ? (
        <>
          <Hero
            className="mt-3"
            label={h.status === 'released' ? '적립된 포인트' : '확인 중인 포인트'}
            value={h.amount}
            unit="P"
            caption={h.eventTitle}
          />

          <Card as="section" className="mt-3" aria-labelledby="hold-status-title">
            <div className="flex items-center justify-between gap-2">
              <h2 id="hold-status-title" className="text-section font-extrabold text-ink">
                {view.title}
              </h2>
              <Tag tone={view.tone}>{view.tag}</Tag>
            </div>
            <p className="mt-1 text-body font-medium text-sub">{view.body}</p>
            <KVList className="mt-3">
              <KVRow label="활동" value={h.eventTitle} />
              <KVRow label="인증 시각" value={formatEventTime(h.checkedInAt, null, false)} nowrap />
              <KVRow label="상태" value={view.tag} />
            </KVList>
            <ListenButton
              className="mt-2"
              text={joinSentences([view.title, `${h.eventTitle}, ${formatNumber(h.amount)}포인트`, view.body])}
            />
          </Card>

          <div className="mt-4" aria-live="polite">
            {message ? (
              <p role="alert" className="mb-2 text-label font-bold text-danger">
                {message}
              </p>
            ) : null}
            {h.status === 'held' && !h.appealedAt ? (
              <>
                <Button block onClick={appeal} disabled={sending}>
                  {sending ? '요청하는 중…' : '확인 요청하기'}
                </Button>
                <p className="mt-1 text-caption font-medium text-sub">담당자에게 먼저 살펴봐 달라고 알려요. 한 번만 보낼 수 있어요.</p>
              </>
            ) : h.status === 'held' && h.appealedAt ? (
              <Notice tone="mint" title="확인 요청을 보냈어요" icon={<Check size={18} strokeWidth={1.8} aria-hidden="true" />}>
                {formatEventTime(h.appealedAt, null, false)}에 보냈어요.
              </Notice>
            ) : (
              <Notice icon={<Clock size={18} strokeWidth={1.8} aria-hidden="true" />} title="확인이 끝났어요">
                포인트 내역에서 잔액을 확인할 수 있어요.
              </Notice>
            )}
            <Link href="/me/points" className={buttonClassName({ variant: 'outline', block: true, className: 'mt-3' })}>
              포인트 내역 보기
            </Link>
          </div>
        </>
      ) : null}
    </main>
  );
}
