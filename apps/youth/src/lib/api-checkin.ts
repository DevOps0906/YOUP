import { createCheckinApi } from '@youp/core/clients/checkin';
import { requester } from './api';

/** QR 인증 보강(명세 07 · ADR 0008): 현장 코드 인증 · 출석 V2 · 적립 확인 중 */
export const checkinApi = createCheckinApi(requester);
