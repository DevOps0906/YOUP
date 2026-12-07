import type { EventSummary } from '@youp/core';
import { stageLabels } from '@youp/core';
import { Card, Tag } from '@youp/ui';
import { ChevronRight, Info } from 'lucide-react';
import Link from 'next/link';
import { formatCost, formatEventTime, formatPoints, kindLabels, stageTone } from '@/lib/format';

export function StageTag({ stage }: { stage: number }) {
  return <Tag tone={stageTone(stage)}>{stageLabels[stage] ?? `${stage}단계`}</Tag>;
}

export interface EventCardProps {
  event: EventSummary;
  /** 추천 이유 한 줄(오늘의 할 일) */
  reason?: string;
  /** 화면에서 1순위 1개만 */
  emphasis?: boolean;
  as?: 'li' | 'div';
}

/** 행사 카드(TodoCard·목록 공통). 일시·비용·포인트는 원문 값 그대로. 누르면 현장 미리보기. */
export function EventCard({ event, reason, emphasis = false, as: Element = 'li' }: EventCardProps) {
  return (
    <Element>
      <Link href={`/event?id=${encodeURIComponent(event.id)}`} className="block rounded-card">
        <Card as="article" variant={emphasis ? 'emphasis' : 'default'}>
          <div className="flex flex-wrap gap-1.5">
            <StageTag stage={event.stage} />
            <Tag tone="neutral">{kindLabels[event.kind] ?? event.kind}</Tag>
          </div>
          <div className="mt-2 flex items-start gap-2">
            <h3 className="min-w-0 flex-1 text-section font-extrabold text-ink">{event.title}</h3>
            <ChevronRight size={20} strokeWidth={1.8} aria-hidden="true" className="mt-0.5 shrink-0 text-muted" />
          </div>
          {reason ? (
            <p className="mt-1 flex gap-1.5 text-label font-medium text-sub">
              <Info size={16} strokeWidth={1.8} aria-hidden="true" className="mt-0.5 shrink-0 text-primary" />
              <span>{reason}</span>
            </p>
          ) : null}
          <p className="mt-2 text-caption font-medium text-sub">
            {formatEventTime(event.startsAt, event.endsAt, event.isOngoing)}
            {event.venueName ? ` · ${event.venueName}` : event.onlineUrl ? ' · 온라인' : ''}
          </p>
          <p className="mt-1 flex gap-3 text-label font-bold">
            <span className="whitespace-nowrap text-ink">{formatCost(event.costWon)}</span>
            <span className="whitespace-nowrap text-primary">{formatPoints(event.rewardPoints)}</span>
          </p>
        </Card>
      </Link>
    </Element>
  );
}
