import { z } from 'zod';
import { IsoDate, IsoDateTime, Uuid } from './common';
import { EventSummary } from './events';

/** 명세 06 · 09: 이동 비용 · 신청 · 다음 걸음 · 문화 다이어리 · 콘솔 단계·사다리(읽기 전용) */

export const TravelMode = z.enum(['walk', 'bus', 'subway', 'transfer', 'online']);
export type TravelMode = z.infer<typeof TravelMode>;

export const ApplicationStatus = z.enum(['applied', 'cancelled', 'attended', 'no_show']);
export type ApplicationStatus = z.infer<typeof ApplicationStatus>;

export const FeedbackChoiceValue = z.enum(['good', 'so_so', 'hard']);

// ---------------------------------------------------------------------
// GET /api/travel-cost/:eventId
// ---------------------------------------------------------------------

/** 이동 정보가 없는 이유. online이면 이동 비용 화면을 생략한다. */
export const TravelUnavailableReason = z.enum(['online', 'no_neighborhood', 'no_estimate']);
export type TravelUnavailableReason = z.infer<typeof TravelUnavailableReason>;

export const TravelCostResponse = z.object({
  event: EventSummary.extend({
    address: z.string().nullable(),
    requiresApplication: z.boolean(),
  }),
  /** 동네 → 장소 경로 캐시(travel_estimates) 기반. 없으면 null + unavailableReason */
  travel: z
    .object({
      mode: TravelMode,
      minutes: z.number().int(),
      transfers: z.number().int(),
      /** 화면에 보이는 왕복 교통비(기후동행카드 보유 시 대중교통 0원) */
      fareRoundTrip: z.number().int(),
      /** 카드 적용 전 왕복 교통비(캐시 값) */
      fareRoundTripRegular: z.number().int(),
      /** fare_table 편도 기본요금(없으면 null) */
      baseFareOneWay: z.number().int().nullable(),
      climateCardApplied: z.boolean(),
      /** 캐시 값이라 ‘예상’으로 표시 */
      estimated: z.boolean(),
      computedAt: IsoDateTime,
    })
    .nullable(),
  unavailableReason: TravelUnavailableReason.nullable(),
  hasClimateCard: z.boolean(),
  /** 참가비 + 왕복 교통비(이동 정보가 없으면 참가비만) */
  totalCostWon: z.number().int(),
  /** 2단계 이상: 교통비 보전 대상 안내만(계산식 미결정 → 금액 없음) */
  subsidyNotice: z.boolean(),
  application: z.object({ status: ApplicationStatus }).nullable(),
});
export type TravelCostResponse = z.infer<typeof TravelCostResponse>;

// ---------------------------------------------------------------------
// 신청 · 취소 · 목록
// ---------------------------------------------------------------------

export const ApplyRequest = z.object({ eventId: Uuid });
export type ApplyRequest = z.infer<typeof ApplyRequest>;

/** PATCH /api/applications/:eventId — 지금은 취소만 */
export const ApplicationPatchRequest = z.object({ status: z.literal('cancelled') });
export type ApplicationPatchRequest = z.infer<typeof ApplicationPatchRequest>;

export const ApplicationItem = z.object({
  eventId: Uuid,
  status: ApplicationStatus,
  createdAt: IsoDateTime,
  updatedAt: IsoDateTime,
  /** 이 시각 전까지 취소하면 불이익 없음(행사 전날 끝). 일정 미정·상시면 null */
  freeCancelUntil: IsoDateTime.nullable(),
  /** 캘린더 점선 날짜(서울 기준 행사 시작일). 일정 미정·상시면 null */
  eventDate: IsoDate.nullable(),
  event: EventSummary.extend({ address: z.string().nullable() }),
});
export type ApplicationItem = z.infer<typeof ApplicationItem>;

export const ApplicationResponse = z.object({ application: ApplicationItem });
export type ApplicationResponse = z.infer<typeof ApplicationResponse>;

export const ApplicationListResponse = z.object({ items: z.array(ApplicationItem) });
export type ApplicationListResponse = z.infer<typeof ApplicationListResponse>;

// ---------------------------------------------------------------------
// GET /api/next-step
// ---------------------------------------------------------------------

/** none: 아직 답 없음 · same: 같은 단계 · step_up: 같은 단계 1 + 한 칸 위 1 · easier: 한 단계 가볍게 */
export const NextStepCase = z.enum(['none', 'same', 'step_up', 'easier']);
export type NextStepCase = z.infer<typeof NextStepCase>;

export const NextStepItem = z.object({
  role: z.enum(['main', 'alt']),
  /** 코드가 만든 이유 문장 */
  reason: z.string(),
  /** 원문 값으로 만든 사실 한 줄(이동·비용·포인트) */
  facts: z.string(),
  event: EventSummary,
});
export type NextStepItem = z.infer<typeof NextStepItem>;

export const NextStepResponse = z.object({
  case: NextStepCase,
  lastChoice: FeedbackChoiceValue.nullable(),
  lastEvent: z.object({ id: Uuid, title: z.string() }).nullable(),
  currentStage: z.number().int().min(0).max(4),
  headline: z.string(),
  message: z.string(),
  items: z.array(NextStepItem).max(2),
});
export type NextStepResponse = z.infer<typeof NextStepResponse>;

// ---------------------------------------------------------------------
// GET /api/diary?month=YYYY-MM
// ---------------------------------------------------------------------

export const DiaryQuery = z.object({ month: z.string().regex(/^\d{4}-\d{2}$/).optional() });

export const DiaryEntry = z.object({
  checkinId: Uuid,
  date: IsoDate,
  eventId: Uuid,
  eventTitle: z.string(),
  kind: z.string(),
  stage: z.number().int().min(0).max(4),
  venueName: z.string().nullable(),
  choice: FeedbackChoiceValue.nullable(),
  comment: z.string().nullable(),
  aiSummary: z.string().nullable(),
  aiTags: z.array(z.string()),
});
export type DiaryEntry = z.infer<typeof DiaryEntry>;

export const DiaryStageChange = z.object({
  date: IsoDate,
  fromStage: z.number().int(),
  toStage: z.number().int(),
  ruleCode: z.string(),
});

export const DiaryResponse = z.object({
  month: z.string(),
  currentStage: z.number().int().min(0).max(4),
  stats: z.object({
    totalCheckins: z.number().int(),
    monthCheckins: z.number().int(),
    venues: z.number().int(),
  }),
  /** 단계별 누적 참여 수 0~4 (사다리 막대) */
  stageCounts: z.array(z.object({ stage: z.number().int().min(0).max(4), count: z.number().int() })),
  entries: z.array(DiaryEntry),
  stageChanges: z.array(DiaryStageChange),
});
export type DiaryResponse = z.infer<typeof DiaryResponse>;

// ---------------------------------------------------------------------
// GET /api/admin/ladder (읽기 전용)
// ---------------------------------------------------------------------

export const LadderStage = z.object({
  stage: z.number().int().min(0).max(4),
  label: z.string(),
  description: z.string(),
  pointsMin: z.number().int().nullable(),
  pointsMax: z.number().int().nullable(),
  pointNote: z.string().nullable(),
  /** 지금 이 단계인 청년 수. 5명 미만이면 null */
  users: z.number().int().nullable(),
});

export const LadderRule = z.object({ code: z.string(), label: z.string(), description: z.string() });

export const AdminLadderResponse = z.object({
  stages: z.array(LadderStage),
  rules: z.array(LadderRule),
  /** 5명 미만 숨김 기준 */
  minGroupSize: z.number().int(),
  changeGuide: z.string(),
});
export type AdminLadderResponse = z.infer<typeof AdminLadderResponse>;
