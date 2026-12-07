import { z } from 'zod';
import { IsoDateTime, Uuid } from './common';
import { EventSummary, PreviewEvidence } from './events';

/** GET /api/recommend/why?id= */
export const RecommendWhyQuery = z.object({ id: Uuid });

/** 근거 한 줄. 값은 모두 코드가 DB 값으로 만든 사실이다(LLM 문장 아님). */
export const WhyFactKey = z.enum(['mode', 'mbti', 'survey', 'habit', 'distance']);
export const WhyFact = z.object({ key: WhyFactKey, label: z.string(), value: z.string() });
export type WhyFact = z.infer<typeof WhyFact>;

export const RecommendWhyResponse = z.object({
  event: EventSummary,
  /** 이유 한 줄: 오늘 저장된 추천(LLM 검증 통과)이면 stored, 아니면 규칙 문장 */
  reason: z.string(),
  reasonSource: z.enum(['stored', 'rules']),
  facts: z.array(WhyFact),
  stage: z.object({ current: z.number().int().min(0).max(4), event: z.number().int().min(0).max(4) }),
});
export type RecommendWhyResponse = z.infer<typeof RecommendWhyResponse>;

/** POST /api/recommend/dismiss — ‘이 추천이 맞지 않아요’ → activity_log(dismiss) */
export const DismissReason = z.enum(['far', 'not_interested', 'time', 'burden']);
export type DismissReason = z.infer<typeof DismissReason>;
export const DismissRequest = z.object({ eventId: Uuid, reason: DismissReason });
export type DismissRequest = z.infer<typeof DismissRequest>;

export const EventStatus = z.enum(['draft', 'pending_approval', 'published', 'closed', 'rejected']);
export const PreviewStatus = z.enum(['draft', 'approved', 'edited']);

/** 부담도 루브릭 (항목별 0~2, 합계 = burden_score). 판정은 코드가 한다. */
export const BurdenRubric = z.object({
  talk: z.number().int().min(0).max(2),
  crowd: z.number().int().min(0).max(2),
  duration: z.number().int().min(0).max(2),
  apply: z.number().int().min(0).max(2),
});
export type BurdenRubric = z.infer<typeof BurdenRubric>;

export const AdminPreview = z.object({
  entry: z.string(),
  duration: z.string(),
  crowd: z.string(),
  talk: z.string(),
  evidence: PreviewEvidence,
  model: z.string(),
  status: PreviewStatus,
  generatedAt: IsoDateTime,
  editedAt: IsoDateTime.nullable(),
});
export type AdminPreview = z.infer<typeof AdminPreview>;

/** GET /api/admin/events — 기관 행사 목록 + 원문(읽기 전용) + AI 미리보기 + 루브릭 */
export const AdminEventItem = EventSummary.extend({
  status: EventStatus,
  address: z.string().nullable(),
  requiresApplication: z.boolean(),
  createdByAgent: z.string().nullable(),
  burdenRubric: BurdenRubric.nullable(),
  source: z
    .object({ type: z.string(), url: z.string().nullable(), rawText: z.string(), fetchedAt: IsoDateTime })
    .nullable(),
  preview: AdminPreview.nullable(),
});
export type AdminEventItem = z.infer<typeof AdminEventItem>;

export const AdminEventsResponse = z.object({
  items: z.array(AdminEventItem),
  /** 미리보기 수정률 = 운영자가 고친 수 / 전체 미리보기 수 */
  previewStats: z.object({ total: z.number().int(), edited: z.number().int() }),
});
export type AdminEventsResponse = z.infer<typeof AdminEventsResponse>;

/** PATCH /api/admin/events/:id/preview — 운영자 수정(원문 값·근거는 그대로) */
const PreviewText = z.string().trim().min(1).max(200);
export const UpdatePreviewRequest = z.object({ entry: PreviewText, duration: PreviewText, crowd: PreviewText, talk: PreviewText });
export type UpdatePreviewRequest = z.infer<typeof UpdatePreviewRequest>;
export const UpdatePreviewResponse = z.object({ preview: AdminPreview });

export const PermissionLevel = z.enum(['L0', 'L1', 'L2', 'L3']);

export const AgentRun = z.object({
  id: z.number().int(),
  agentCode: z.string(),
  status: z.enum(['running', 'ok', 'error']),
  startedAt: IsoDateTime,
  finishedAt: IsoDateTime.nullable(),
  tokensIn: z.number().int(),
  tokensOut: z.number().int(),
  costWon: z.number().int(),
  summary: z.string().nullable(),
});
export type AgentRun = z.infer<typeof AgentRun>;

/** GET /api/admin/agents — 에이전트 · 권한 · 최근 실행 · 이번 달 LLM 비용 */
export const AdminAgentsResponse = z.object({
  month: z.string(),
  monthCostWon: z.number().int(),
  /** LLM_MONTHLY_BUDGET_KRW. 설정이 없으면 null */
  budgetWon: z.number().int().nullable(),
  overBudget: z.boolean(),
  agents: z.array(
    z.object({
      code: z.string(),
      name: z.string(),
      schedule: z.string(),
      modelTier: z.string(),
      permissions: z.array(z.object({ action: z.string(), level: PermissionLevel })),
      lastRun: AgentRun.nullable(),
      monthRuns: z.number().int(),
      monthCostWon: z.number().int(),
    }),
  ),
  recentRuns: z.array(AgentRun),
});
export type AdminAgentsResponse = z.infer<typeof AdminAgentsResponse>;
