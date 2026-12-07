import type { ErrorCode } from '../contracts/common';

/** 화면에 보이는 오류 안내 (‘부정’·‘의심’·‘고립’ 같은 말은 쓰지 않는다) */
export const errorMessages: Record<ErrorCode, string> = {
  UNAUTHORIZED: '다시 로그인해 주세요.',
  FORBIDDEN: '이 기능을 쓸 수 있는 권한이 없어요.',
  BAD_REQUEST: '입력한 내용을 다시 확인해 주세요.',
  NOT_FOUND: '찾는 내용이 없어요.',
  QR_INVALID: 'YOUP 현장 QR이 아니에요. 입구의 QR을 비춰 주세요.',
  QR_EXPIRED: 'QR이 바뀌었어요, 다시 비춰 주세요.',
  OUT_OF_RANGE: '조금 더 가까이 가서 다시 비춰 주세요.',
  ALREADY_CHECKED_IN: '오늘은 이미 이곳에서 인증했어요.',
  EVENT_NOT_OPEN: '지금은 인증할 수 없는 활동이에요.',
  NO_CHECKIN_TODAY: '오늘 참여 인증을 하면 출석 도장을 찍을 수 있어요.',
  ALREADY_ATTENDED: '오늘 출석 도장은 이미 찍었어요.',
  ALREADY_SUBMITTED: '이미 남긴 답이에요. 고마워요!',
  DAILY_CAP_REACHED: '오늘 받을 수 있는 포인트를 모두 받았어요.',
  INSUFFICIENT_POINTS: '포인트가 부족해요.',
  ALREADY_APPLIED: '이미 신청했어요.',
  NOT_APPLIED: '신청한 내역이 없어요.',
  COUPON_UNAVAILABLE: '지금은 교환할 수 없는 쿠폰이에요.',
  PIN_INVALID: '상점 확인 번호가 맞지 않아요.',
  PIN_LOCKED: '확인 번호를 여러 번 틀렸어요. 잠시 후 다시 시도해 주세요.',
  CODE_INVALID: '현장 화면의 6자리 코드를 다시 확인해 주세요.',
  AUDIO_INVALID: '소리를 알아듣지 못했어요. 다시 말해 주세요.',
  AUDIO_TOO_LONG: '1분 안으로 말해 주세요.',
  CONSENT_REQUIRED: '말로 남기려면 먼저 안내를 확인해 주세요.',
  RATE_LIMITED: '조금 뒤에 다시 시도해 주세요.',
  UNAVAILABLE: '지금은 이 기능을 쓸 수 없어요. 화면에서 직접 해 주세요.',
  INTERNAL: '잠시 후 다시 시도해 주세요.',
};

/** 단계 이름은 시안·콘솔 사다리 설정이 정하면 바꾼다 (현재는 번호만) */
export const stageLabels = ['0단계', '1단계', '2단계', '3단계', '4단계'] as const;

export const ledgerReasonLabels: Record<string, string> = {
  signup: '가입',
  mbti_test: 'MBTI 성향 테스트',
  life_survey: '생활 설문',
  status_check: '월 1회 상태 체크',
  participation: '참여 인증',
  first_visit_bonus: '첫 참여 보너스',
  attendance: '출석 도장',
  weekly_bonus: '주 3회 출석 보너스',
  feedback: '어땠나요?',
  travel_subsidy: '교통비 보전',
  hold_release: '확인 후 적립',
  coupon_redeem: '쿠폰 교환',
  expire: '소멸',
  adjust: '조정',
};
