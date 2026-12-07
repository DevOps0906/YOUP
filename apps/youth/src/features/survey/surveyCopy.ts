import type { MbtiLetter } from '@youp/core/contracts/survey';

/** 기획서 10-1 고정 문구 (바꾸지 않는다) */
export const MBTI_NOTICE = '공식 MBTI® 검사가 아니라 여가 활동을 고르기 위해 만든 12문항이에요.';

/** 기획서 10-1 ‘추천 반영’ — 결과 화면 ‘추천에 이렇게 반영돼요’ */
export const MBTI_REFLECTION: Record<MbtiLetter, string> = {
  E: '모임·클래스처럼 함께하는 활동을 조금 더 보여 드려요',
  I: '혼자 천천히 둘러보는 관람을 조금 더 보여 드려요',
  S: '손으로 직접 해 보는 체험을 앞에 둬요',
  N: '해설·북토크처럼 이야기가 있는 활동을 앞에 둬요',
  T: '시간·비용·거리를 먼저 보여 드려요',
  F: '분위기와 다녀온 사람의 소감을 먼저 보여 드려요',
  J: '미리 신청할 수 있는 활동을 먼저 알려 드려요',
  P: '오늘 바로 갈 수 있는 활동을 먼저 알려 드려요',
};

export const MBTI_LETTER_LABELS: Record<MbtiLetter, string> = {
  E: '외향',
  I: '내향',
  S: '감각',
  N: '직관',
  T: '사고',
  F: '감정',
  J: '계획',
  P: '즉흥',
};
