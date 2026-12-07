import { describe, expect, it } from 'vitest';
import { nativeKorean, sinoKorean, splitForSpeech, toSpeechText } from './speech';

describe('한자어 수', () => {
  it.each([
    [0, '영'],
    [1, '일'],
    [10, '십'],
    [15, '십오'],
    [100, '백'],
    [500, '오백'],
    [1500, '천오백'],
    [3000, '삼천'],
    [10000, '만'],
    [12345, '만이천삼백사십오'],
    [210000, '이십일만'],
    [100000000, '일억'],
  ])('%i → %s', (n, s) => expect(sinoKorean(n)).toBe(s));
});

describe('고유어 수', () => {
  it.each([
    [1, '한'],
    [2, '두'],
    [3, '세'],
    [12, '열두'],
    [20, '스무'],
    [25, '스물다섯'],
    [100, '백'],
  ])('%i → %s', (n, s) => expect(nativeKorean(n)).toBe(s));
});

describe('소리로 읽기 좋은 문장', () => {
  it('포인트·금액·거리는 한자어', () => {
    expect(toSpeechText('+500P')).toBe('오백 포인트 적립');
    expect(toSpeechText('-3,000P')).toBe('삼천 포인트 사용');
    expect(toSpeechText('잔액 1,550P')).toBe('잔액 천오백오십 포인트');
    expect(toSpeechText('왕복 3,000원')).toBe('왕복 삼천 원');
    expect(toSpeechText('50m 안')).toBe('오십 미터 안');
  });

  it('시각·사람·개수·횟수는 고유어', () => {
    expect(toSpeechText('오후 2시')).toBe('오후 두 시');
    expect(toSpeechText('약 2시간')).toBe('약 두 시간');
    expect(toSpeechText('4명 정원')).toBe('네 명 정원');
    expect(toSpeechText('주 3번')).toBe('주 세 번');
  });

  it('24시간 시각은 오전·오후 + 고유어 시', () => {
    expect(toSpeechText('14:00 시작')).toBe('오후 두 시 시작');
    expect(toSpeechText('09:30')).toBe('오전 아홉 시 삼십 분');
    expect(toSpeechText('00:05')).toBe('오전 열두 시 오 분');
    expect(toSpeechText('12:00')).toBe('오후 열두 시');
  });

  it('분은 한자어, 기호는 쉼표로', () => {
    expect(toSpeechText('걸어서 8분 · 무료 · +500P')).toBe('걸어서 팔 분, 무료, 오백 포인트 적립');
    expect(toSpeechText('기획전 「동네의 기억」')).toBe('기획전 동네의 기억');
  });

  it('문장 단위로 나눈다', () => {
    expect(splitForSpeech('첫 문장이에요. 둘째 문장이에요!\n셋째')).toEqual(['첫 문장이에요.', '둘째 문장이에요!', '셋째']);
    const long = splitForSpeech('가나다라마바사, 아자차카타파하, 가나다라마바사', 16);
    expect(long.every((s) => s.length <= 17)).toBe(true);
  });
});
