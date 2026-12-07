import { z } from 'zod';
import { IsoDate, IsoDateTime, Uuid } from './common';

/** 명세 02·03 — 첫 화면 관심·오늘의 방식, MBTI 성향 테스트, 생활 설문, 월 1회 상태 체크, 콘솔 설문 집계 */

export const SurveyCode = z.enum(['mbti', 'life', 'status_check']);
export type SurveyCode = z.infer<typeof SurveyCode>;

export const MbtiAxis = z.enum(['EI', 'SN', 'TF', 'JP']);
export type MbtiAxis = z.infer<typeof MbtiAxis>;
export const MbtiLetter = z.enum(['E', 'I', 'S', 'N', 'T', 'F', 'J', 'P']);
export type MbtiLetter = z.infer<typeof MbtiLetter>;
export const MbtiType = z.string().regex(/^[EI][SN][TF][JP]$/);

/** 축 → 두 글자 (앞 글자가 왼쪽) */
export const mbtiAxisLetters: Record<MbtiAxis, readonly [MbtiLetter, MbtiLetter]> = {
  EI: ['E', 'I'],
  SN: ['S', 'N'],
  TF: ['T', 'F'],
  JP: ['J', 'P'],
};

/** 첫 화면 관심 칩 8개 (profiles.interests 값) */
export const Interest = z.enum(['exhibition', 'performance', 'book', 'walk', 'music', 'movie', 'craft', 'photo']);
export type Interest = z.infer<typeof Interest>;
export const interestLabels: Record<Interest, string> = {
  exhibition: '전시',
  performance: '공연',
  book: '책',
  walk: '걷기',
  music: '음악',
  movie: '영화',
  craft: '공예',
  photo: '사진',
};

/** 오늘의 방식 0~3 (profiles.today_mode). 고른 값까지의 단계만 추천 후보가 된다 */
export const TodayMode = z.number().int().min(0).max(3);

export const SurveyOption = z.object({
  value: z.string(),
  label: z.string(),
  hint: z.string().optional(),
  /** 고르기와 따로 켜고 끄는 항목 (예: 기후동행카드) */
  toggle: z.boolean().optional(),
});
export type SurveyOption = z.infer<typeof SurveyOption>;

export const SurveyQuestion = z.object({
  id: Uuid,
  ord: z.number().int(),
  code: z.string(),
  prompt: z.string(),
  multi: z.boolean(),
  options: z.array(SurveyOption),
  mbtiAxis: MbtiAxis.nullable(),
});
export type SurveyQuestion = z.infer<typeof SurveyQuestion>;

/** 한 문항의 답: 하나 고르기 = 문자열, 여러 개 = 배열, 건너뜀 = null */
export const SurveyAnswer = z.union([z.string().max(40), z.array(z.string().max(40)).max(10)]).nullable();
export type SurveyAnswer = z.infer<typeof SurveyAnswer>;

/** GET /api/survey/:code — 문항 + 이번 기간의 내 답 */
export const SurveyDetailResponse = z.object({
  code: SurveyCode,
  title: z.string(),
  reward: z.number().int(),
  repeatRule: z.enum(['once', 'monthly']),
  period: IsoDate,
  completed: z.boolean(),
  questions: z.array(SurveyQuestion),
  /** 문항 code → 답 (답한 문항만) */
  answers: z.record(z.string(), SurveyAnswer),
  /** 켜 둔 토글 값 (생활 설문: climate_card) */
  toggles: z.array(z.string()),
});
export type SurveyDetailResponse = z.infer<typeof SurveyDetailResponse>;

/** PUT /api/survey/:code — 답 저장. complete=true면 완료 처리(포인트는 complete_survey가 1회만) */
export const SaveSurveyRequest = z.object({
  answers: z.record(z.string().max(40), SurveyAnswer),
  toggles: z.array(z.string().max(40)).max(10).optional(),
  complete: z.boolean().optional(),
});
export type SaveSurveyRequest = z.infer<typeof SaveSurveyRequest>;

export const SaveSurveyResponse = z.object({
  completed: z.boolean(),
  /** 이번 요청으로 실제 쌓인 포인트 (이미 받았으면 0) */
  awarded: z.number().int(),
});
export type SaveSurveyResponse = z.infer<typeof SaveSurveyResponse>;

/** PUT /api/mbti — 12문항 답(test) 또는 직접 입력(manual) */
export const SaveMbtiRequest = z.discriminatedUnion('source', [
  z.object({ source: z.literal('test'), answers: z.record(z.string().max(10), MbtiLetter) }),
  z.object({ source: z.literal('manual'), type: MbtiType }),
]);
export type SaveMbtiRequest = z.infer<typeof SaveMbtiRequest>;

export const MbtiAxisScores = z.partialRecord(MbtiLetter, z.number().int());
export type MbtiAxisScores = z.infer<typeof MbtiAxisScores>;

export const MbtiResult = z.object({
  type: MbtiType,
  source: z.enum(['test', 'manual']),
  axisScores: MbtiAxisScores,
  updatedAt: IsoDateTime,
});
export type MbtiResult = z.infer<typeof MbtiResult>;

export const SaveMbtiResponse = MbtiResult.extend({ awarded: z.number().int() });
export type SaveMbtiResponse = z.infer<typeof SaveMbtiResponse>;

/** GET /api/profile — 첫 화면 선택값 + 설문 완료 여부 */
export const ProfilePrefsResponse = z.object({
  todayMode: TodayMode,
  interests: z.array(Interest),
  mbti: MbtiResult.nullable(),
  surveys: z.object({
    mbti: z.boolean(),
    life: z.boolean(),
    statusCheckThisMonth: z.boolean(),
  }),
});
export type ProfilePrefsResponse = z.infer<typeof ProfilePrefsResponse>;

/** PATCH /api/profile — 바꾼 값만 */
export const UpdateProfileRequest = z
  .object({
    todayMode: TodayMode.optional(),
    interests: z.array(Interest).max(8).optional(),
  })
  .refine((v) => v.todayMode !== undefined || v.interests !== undefined);
export type UpdateProfileRequest = z.infer<typeof UpdateProfileRequest>;

/** GET /api/admin/surveys — 기관 설문 집계. 5명 미만은 null(화면 ‘—’) */
const KCount = z.number().int().nullable();
export const AdminSurveysResponse = z.object({
  month: IsoDate,
  totals: z.object({
    mbtiUsers: KCount,
    lifeCompleted: KCount,
    statusCheckThisMonth: KCount,
  }),
  mbtiAxes: z.array(
    z.object({
      axis: MbtiAxis,
      letters: z.array(z.object({ letter: MbtiLetter, users: KCount })),
    }),
  ),
  questions: z.array(
    z.object({
      surveyCode: z.enum(['life', 'status_check']),
      code: z.string(),
      prompt: z.string(),
      options: z.array(z.object({ value: z.string(), label: z.string(), users: KCount })),
    }),
  ),
});
export type AdminSurveysResponse = z.infer<typeof AdminSurveysResponse>;
