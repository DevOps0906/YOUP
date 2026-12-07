import { formatNumber } from '@youp/ui';
import type { TagTone } from '@youp/ui';

const TIME_ZONE = 'Asia/Seoul';

/** 서울 기준 오늘 'YYYY-MM-DD' */
export function todaySeoul(now: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: TIME_ZONE, year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
}

/** 'YYYY-MM'을 delta개월 옮긴다. */
export function shiftMonth(month: string, delta: number): string {
  const [y = 1970, m = 1] = month.split('-').map(Number);
  const d = new Date(Date.UTC(y, m - 1 + delta, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
}

const partsFormat = new Intl.DateTimeFormat('ko-KR', {
  timeZone: TIME_ZONE,
  month: 'numeric',
  day: 'numeric',
  weekday: 'short',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

function parts(iso: string) {
  const map: Record<string, string> = {};
  for (const p of partsFormat.formatToParts(new Date(iso))) map[p.type] = p.value;
  return {
    date: `${map.month ?? ''}월 ${map.day ?? ''}일(${map.weekday ?? ''})`,
    time: `${map.hour ?? ''}:${map.minute ?? ''}`,
  };
}

/** 원문 일시를 읽기 쉬운 글자로만 바꾼다(값은 그대로). 예: 12월 14일(토) 14:00~16:00 */
export function formatEventTime(startsAt: string | null, endsAt: string | null, isOngoing: boolean): string {
  if (!startsAt) return isOngoing ? '상시 운영' : '일정 미정';
  const start = parts(startsAt);
  if (!endsAt) return `${start.date} ${start.time}`;
  const end = parts(endsAt);
  if (end.date === start.date) return `${start.date} ${start.time}~${end.time}`;
  return `${start.date} ${start.time} ~ ${end.date}`;
}

/** 'M월 D일(요일)' */
export function formatDay(isoDate: string): string {
  return parts(`${isoDate}T12:00:00+09:00`).date;
}

/** 원장 표시용 'MM.DD' */
export function formatShortDate(iso: string): string {
  const [, m = '', d = ''] = new Intl.DateTimeFormat('en-CA', { timeZone: TIME_ZONE, year: 'numeric', month: '2-digit', day: '2-digit' })
    .format(new Date(iso))
    .split('-');
  return `${m}.${d}`;
}

export function formatCost(costWon: number): string {
  return costWon === 0 ? '무료' : `${formatNumber(costWon)}원`;
}

export function formatPoints(points: number): string {
  return `+${formatNumber(points)}P`;
}

const STAGE_TONES: readonly TagTone[] = ['white', 'mint', 'warn', 'navy', 'navy'];

export function stageTone(stage: number): TagTone {
  return STAGE_TONES[stage] ?? 'neutral';
}

export const kindLabels: Record<string, string> = {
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

export const travelModeLabels: Record<string, string> = {
  walk: '도보',
  transit: '대중교통',
  bus: '버스',
  subway: '지하철',
  bike: '자전거',
};
