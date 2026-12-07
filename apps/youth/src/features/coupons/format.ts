import { formatNumber } from '@youp/ui';

const dateFormat = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit' });

/** ISO 시각 → 'YYYY.MM.DD' (서울) */
export function formatDate(iso: string): string {
  return dateFormat.format(new Date(iso)).replaceAll('-', '.');
}

/** 직선거리 표시 (서버 값 그대로, 1km부터 소수 1자리) */
export function formatDistance(m: number): string {
  return m < 1000 ? `${formatNumber(m)}m` : `${(m / 1000).toFixed(1)}km`;
}
