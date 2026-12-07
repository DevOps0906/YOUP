import type { Requester } from '../client';
import { CheckinResponse } from '../contracts/checkin';
import * as c from '../contracts/checkin-code';

/** 명세 07 클라이언트 (앱·콘솔: `createCheckinApi(requester)`) — 현장 코드 인증 · 출석 V2 · 적립 확인 중 */
export const createCheckinApi = ({ request, q }: Requester) => ({
  checkinCode: (body: c.CheckinCodeRequest) => request(CheckinResponse, 'POST', '/api/checkin/code', body),
  sites: (eventId?: string) => request(c.CheckinSitesResponse, 'GET', `/api/checkin/sites${q({ eventId })}`),
  attendance: () => request(c.AttendanceV2Response, 'POST', '/api/attendance'),
  hold: (id: string) => request(c.HoldDetailResponse, 'GET', `/api/points/holds/${encodeURIComponent(id)}`),
  appealHold: (id: string) => request(c.HoldAppealResponse, 'POST', `/api/points/holds/${encodeURIComponent(id)}/appeal`),
  /** 현장 QR 화면(V2, 6자리 코드 포함). kioskKey는 기기에 저장된 값 */
  kioskQr: (site: string, kioskKey: string) =>
    request(c.KioskQrV2Response, 'GET', `/api/kiosk/qr-token${q({ site })}`, undefined, { 'x-kiosk-key': kioskKey }),
});

export type CheckinApi = ReturnType<typeof createCheckinApi>;
