import type { Requester } from '../client';
import * as c from '../contracts/journey';

/** 명세 06 · 09 클라이언트: 이동 비용 · 신청 · 다음 걸음 · 다이어리 · 콘솔 사다리 */
export const createJourneyApi = ({ request, q }: Requester) => ({
  travelCost: (eventId: string) => request(c.TravelCostResponse, 'GET', `/api/travel-cost/${encodeURIComponent(eventId)}`),
  apply: (eventId: string) => request(c.ApplicationResponse, 'POST', '/api/applications', { eventId } satisfies c.ApplyRequest),
  cancelApplication: (eventId: string) =>
    request(c.ApplicationResponse, 'PATCH', `/api/applications/${encodeURIComponent(eventId)}`, {
      status: 'cancelled',
    } satisfies c.ApplicationPatchRequest),
  applications: () => request(c.ApplicationListResponse, 'GET', '/api/applications'),
  nextStep: () => request(c.NextStepResponse, 'GET', '/api/next-step'),
  diary: (month?: string) => request(c.DiaryResponse, 'GET', `/api/diary${q({ month })}`),
  admin: {
    ladder: () => request(c.AdminLadderResponse, 'GET', '/api/admin/ladder'),
  },
});

export type JourneyApi = ReturnType<typeof createJourneyApi>;
