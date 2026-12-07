'use client';

import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { ReactNode } from 'react';
import { cx } from '../lib/cx';

export type CalendarMarkKind = 'attended' | 'applied';

export interface CalendarMark {
  /** 'YYYY-MM-DD' */
  date: string;
  kind: CalendarMarkKind;
}

export interface CalendarProps {
  /** 'YYYY-MM' */
  month: string;
  marks?: CalendarMark[];
  /** 'YYYY-MM-DD' */
  today?: string;
  /** 'YYYY-MM-DD' */
  selected?: string;
  /** 있으면 날짜 칸이 버튼이 된다 */
  onSelect?: (date: string) => void;
  /** 있으면 머리글에 ‹ › 월 이동 버튼 */
  onPrevMonth?: () => void;
  onNextMonth?: () => void;
  /** 머리글 대체(기본: 'YYYY년 M월') */
  title?: ReactNode;
  className?: string;
}

const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'] as const;

const KIND_LABEL: Record<CalendarMarkKind, string> = {
  attended: '참여함',
  applied: '신청함',
};

function pad(n: number): string {
  return n < 10 ? `0${n}` : String(n);
}

function parseMonth(month: string): { year: number; month: number } | null {
  const match = /^(\d{4})-(\d{2})$/.exec(month);
  if (!match) return null;
  const year = Number(match[1]);
  const m = Number(match[2]);
  if (m < 1 || m > 12) return null;
  return { year, month: m };
}

const navClass =
  'inline-flex size-11 items-center justify-center rounded-button-app text-ink hover:bg-divider disabled:text-muted';

/** 출석 캘린더. 7열, 칸 높이 36, 간격 4. 참여(민트+점) · 신청(점선) · 오늘(테두리/참여 시 채움) · 선택(남색 링). */
export function Calendar({
  month,
  marks = [],
  today,
  selected,
  onSelect,
  onPrevMonth,
  onNextMonth,
  title,
  className,
}: CalendarProps) {
  const parsed = parseMonth(month);
  if (!parsed) return null;
  const { year, month: m } = parsed;

  const firstWeekday = new Date(year, m - 1, 1).getDay();
  const daysInMonth = new Date(year, m, 0).getDate();
  const markByDate = new Map<string, CalendarMarkKind>();
  for (const mark of marks) {
    // 같은 날 참여가 신청보다 우선
    if (mark.kind === 'attended' || !markByDate.has(mark.date)) markByDate.set(mark.date, mark.kind);
  }

  const cells: ReactNode[] = [];
  for (let i = 0; i < firstWeekday; i += 1) {
    cells.push(<div key={`blank-${i}`} aria-hidden="true" />);
  }
  for (let day = 1; day <= daysInMonth; day += 1) {
    const date = `${year}-${pad(m)}-${pad(day)}`;
    const kind = markByDate.get(date);
    const isToday = date === today;
    const isSelected = date === selected;
    const attended = kind === 'attended';
    const filledToday = isToday && attended;

    let stateClass: string;
    if (filledToday) stateClass = 'border-primary bg-primary font-extrabold text-surface';
    else if (attended) stateClass = 'border-app-primary-soft bg-app-primary-soft font-bold text-ink';
    else if (kind === 'applied')
      stateClass = cx('border-dashed border-primary', isToday ? 'font-extrabold text-primary' : 'font-medium text-ink');
    else if (isToday) stateClass = 'border-primary font-extrabold text-primary';
    else stateClass = 'border-transparent font-medium text-ink';

    const cellClass = cx(
      'relative flex h-9 w-full flex-col items-center justify-center rounded-calendar-cell border text-label tabular-nums',
      stateClass,
      isSelected && 'ring-2 ring-navy ring-offset-1',
    );
    const content = (
      <>
        <span aria-hidden={onSelect ? undefined : true}>{day}</span>
        {attended ? (
          <span
            aria-hidden="true"
            className={cx('absolute bottom-1 size-1 rounded-full', filledToday ? 'bg-surface' : 'bg-app-primary')}
          />
        ) : null}
      </>
    );
    const label = [`${m}월 ${day}일`, isToday ? '오늘' : null, kind ? KIND_LABEL[kind] : null].filter(Boolean).join(', ');

    cells.push(
      onSelect ? (
        <button
          key={date}
          type="button"
          aria-label={label}
          aria-pressed={isSelected}
          aria-current={isToday ? 'date' : undefined}
          onClick={() => onSelect(date)}
          className={cellClass}
        >
          {content}
        </button>
      ) : (
        <div key={date} aria-current={isToday ? 'date' : undefined} className={cellClass}>
          {content}
          <span className="sr-only">{label}</span>
        </div>
      ),
    );
  }

  const heading = title ?? `${year}년 ${m}월`;
  const hasNav = Boolean(onPrevMonth || onNextMonth);

  return (
    <div className={className}>
      <div className="mb-2 flex h-11 items-center justify-between">
        {hasNav ? (
          <button type="button" aria-label="이전 달" onClick={onPrevMonth} disabled={!onPrevMonth} className={navClass}>
            <ChevronLeft size={20} strokeWidth={1.8} aria-hidden="true" />
          </button>
        ) : null}
        <p className="flex-1 text-center text-card-title font-extrabold text-ink" aria-live="polite">
          {heading}
        </p>
        {hasNav ? (
          <button type="button" aria-label="다음 달" onClick={onNextMonth} disabled={!onNextMonth} className={navClass}>
            <ChevronRight size={20} strokeWidth={1.8} aria-hidden="true" />
          </button>
        ) : null}
      </div>
      <div className="grid grid-cols-7 gap-1" aria-hidden="true">
        {WEEKDAYS.map((w) => (
          <div key={w} className="py-1 text-center text-caption font-bold text-muted">
            {w}
          </div>
        ))}
      </div>
      <div className="mt-1 grid grid-cols-7 gap-1">{cells}</div>
    </div>
  );
}
