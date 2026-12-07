import { createRewardsApi } from '@youp/core/clients/rewards';
import { requester } from './api';

/** 포인트·예산 · 성과 리포트 · 감사 로그(명세 10·12) api */
export const rewardsApi = createRewardsApi(requester);

/** 5명 미만(null)은 ‘—’ */
export const HIDDEN = '—';

export function kValue(value: number | null, format: (n: number) => string): string {
  return value === null ? HIDDEN : format(value);
}
