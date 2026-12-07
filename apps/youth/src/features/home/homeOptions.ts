import { Interest, interestLabels, type Interest as InterestValue } from '@youp/core/contracts/survey';

export const INTEREST_OPTIONS: { value: InterestValue; label: string }[] = Interest.options.map((value) => ({
  value,
  label: interestLabels[value],
}));

/** 오늘의 방식 0~3 — 고른 값까지의 단계만 추천한다 (명세 02) */
export const TODAY_MODES: { value: number; title: string; hint: string }[] = [
  { value: 0, title: '집에서 가볍게', hint: '온라인으로 보고 듣기만 해요' },
  { value: 1, title: '동네에서 혼자', hint: '가까운 곳을 혼자 둘러봐요' },
  { value: 2, title: '조금 멀리 가 볼래요', hint: '버스 타고 가는 곳, 작은 클래스까지' },
  { value: 3, title: '사람들과 함께', hint: '모임·봉사처럼 함께하는 활동까지' },
];
