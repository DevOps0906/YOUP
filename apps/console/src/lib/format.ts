const dateTimeFormat = new Intl.DateTimeFormat('ko-KR', {
  month: 'numeric',
  day: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
  timeZone: 'Asia/Seoul',
});

/** ISO 시각 → `12. 7. 14:05` (서울 시간) */
export function formatDateTime(iso: string): string {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? iso : dateTimeFormat.format(date);
}

/** `YYYY-MM-DD` → `12월 7일` */
export function formatDay(isoDate: string): string {
  const [, m, d] = isoDate.split('-');
  return m && d ? `${Number(m)}월 ${Number(d)}일` : isoDate;
}

/** 5명 미만은 집계 뷰가 null로 돌려준다. */
export const UNDER_FIVE = '5명 미만';
