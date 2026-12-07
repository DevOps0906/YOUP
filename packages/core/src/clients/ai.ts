import type { Requester } from '../client';
import { OkResponse } from '../contracts/admin';
import * as c from '../contracts/ai';

/** 명세 04·05·12: 추천 이유 · 맞지 않아요 · 콘솔 행사·미션 · AI 에이전트 */
export const createAiApi = ({ request, q }: Requester) => ({
  why: (eventId: string) => request(c.RecommendWhyResponse, 'GET', `/api/recommend/why${q({ id: eventId })}`),
  dismiss: (body: c.DismissRequest) => request(OkResponse, 'POST', '/api/recommend/dismiss', body),
  admin: {
    events: () => request(c.AdminEventsResponse, 'GET', '/api/admin/events'),
    updatePreview: (eventId: string, body: c.UpdatePreviewRequest) =>
      request(c.UpdatePreviewResponse, 'PATCH', `/api/admin/events/${encodeURIComponent(eventId)}/preview`, body),
    agents: () => request(c.AdminAgentsResponse, 'GET', '/api/admin/agents'),
  },
});

export type AiApi = ReturnType<typeof createAiApi>;
