import { z } from 'zod';
import { IsoDate, IsoDateTime, Uuid } from './common';

export const EventKind = z.enum([
  'online', 'exhibition', 'performance', 'class', 'walk_mission', 'book', 'volunteer', 'civic', 'job_experience', 'other',
]);

/** 목록·카드에 쓰는 행사 요약. 일시·장소·비용·포인트는 원문 값 그대로. */
export const EventSummary = z.object({
  id: Uuid,
  title: z.string(),
  kind: EventKind,
  categories: z.array(z.string()),
  stage: z.number().int().min(0).max(4),
  burdenScore: z.number().int().nullable(),
  startsAt: IsoDateTime.nullable(),
  endsAt: IsoDateTime.nullable(),
  isOngoing: z.boolean(),
  costWon: z.number().int(),
  rewardPoints: z.number().int(),
  venueName: z.string().nullable(),
  onlineUrl: z.string().nullable(),
});
export type EventSummary = z.infer<typeof EventSummary>;

/** GET /api/events?stage= */
export const EventListQuery = z.object({ stage: z.coerce.number().int().min(0).max(4).optional() });
export const EventListResponse = z.object({ items: z.array(EventSummary) });
export type EventListResponse = z.infer<typeof EventListResponse>;

export const PreviewEvidence = z.record(z.string(), z.object({ quote: z.string(), url: z.string().optional() }));

/** GET /api/events/:id/preview — 원문 값 + AI 미리보기(승인된 것만) */
export const EventPreviewResponse = z.object({
  event: EventSummary.extend({ address: z.string().nullable(), requiresApplication: z.boolean() }),
  preview: z
    .object({
      entry: z.string(),
      duration: z.string(),
      crowd: z.string(),
      talk: z.string(),
      evidence: PreviewEvidence,
    })
    .nullable(),
  travel: z.object({ mode: z.string(), minutes: z.number().int(), fareRoundTrip: z.number().int() }).nullable(),
});
export type EventPreviewResponse = z.infer<typeof EventPreviewResponse>;

/** GET /api/recommend — 오늘의 할 일 1~3개 */
export const RecommendItem = z.object({
  rank: z.number().int().min(1).max(3),
  reason: z.string(),
  event: EventSummary,
});
export const RecommendResponse = z.object({
  date: IsoDate,
  source: z.enum(['stored', 'rules']),
  items: z.array(RecommendItem).max(3),
});
export type RecommendResponse = z.infer<typeof RecommendResponse>;
