/** 표시용 숫자 서식(천 단위 쉼표). 값 계산은 하지 않는다. */
export function formatNumber(value: number | string): string {
  return typeof value === 'number' ? value.toLocaleString('ko-KR') : value;
}
