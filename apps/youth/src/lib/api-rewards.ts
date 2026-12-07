import { createRewardsApi } from '@youp/core/clients/rewards';
import { requester } from './api';

/** 쿠폰 교환 · 쿠폰 패스 · 상점 PIN 사용 처리(명세 10) api */
export const rewardsApi = createRewardsApi(requester);
