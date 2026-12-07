/**
 * 화면 문장 → 소리로 읽기 좋은 문장 (한국어 텍스트 정규화, TN).
 * 근거: AI_Voice D16·D34 "화면용 값을 그대로 읽지 않는다" — 금액·포인트·거리는 한자어 수,
 * 시각·사람 수·개수·횟수·시간은 고유어 수로 읽는다. 값은 바꾸지 않고 읽는 법만 바꾼다.
 */
const DIGITS = ['', '일', '이', '삼', '사', '오', '육', '칠', '팔', '구'];
const SMALL_UNITS = ['', '십', '백', '천'];
const BIG_UNITS = ['', '만', '억', '조'];

/** 한자어 수: 1500 → "천오백", 10000 → "만", 0 → "영" */
export function sinoKorean(n: number): string {
  if (!Number.isInteger(n) || n < 0) return String(n);
  if (n === 0) return '영';
  let out = '';
  let group = 0;
  let rest = n;
  while (rest > 0) {
    const chunk = rest % 10000;
    if (chunk > 0) {
      let part = '';
      let c = chunk;
      for (let i = 0; i < 4 && c > 0; i++) {
        const d = c % 10;
        if (d > 0) part = (d === 1 && i > 0 ? '' : (DIGITS[d] ?? '')) + (SMALL_UNITS[i] ?? '') + part;
        c = Math.floor(c / 10);
      }
      // "일만"은 "만"으로 읽는다
      if (group === 1 && part === '일') part = '';
      out = part + (BIG_UNITS[group] ?? '') + out;
    }
    rest = Math.floor(rest / 10000);
    group++;
  }
  return out;
}

const NATIVE_ONES = ['', '한', '두', '세', '네', '다섯', '여섯', '일곱', '여덟', '아홉'];
const NATIVE_TENS = ['', '열', '스물', '서른', '마흔', '쉰', '예순', '일흔', '여든', '아흔'];

/** 고유어 수(관형형): 2 → "두", 12 → "열두", 20 → "스무". 100 이상은 한자어로 */
export function nativeKorean(n: number): string {
  if (!Number.isInteger(n) || n <= 0 || n >= 100) return sinoKorean(n);
  if (n === 20) return '스무';
  return (NATIVE_TENS[Math.floor(n / 10)] ?? '') + (NATIVE_ONES[n % 10] ?? '');
}

const num = (s: string) => Number(s.replace(/,/g, ''));
const NUM = String.raw`(\d{1,3}(?:,\d{3})+|\d+)`;

/** 화면 문장을 TTS가 읽기 좋은 문장으로 바꾼다 */
export function toSpeechText(text: string): string {
  return (
    text
      // 24시간 시각 14:00 → 오후 두 시, 09:30 → 오전 아홉 시 삼십 분
      .replace(/\b([01]?\d|2[0-3]):([0-5]\d)\b/g, (_, h: string, m: string) => {
        const hour = Number(h);
        const min = Number(m);
        const h12 = hour % 12 === 0 ? 12 : hour % 12;
        const ampm = hour < 12 ? '오전' : '오후';
        return `${ampm} ${nativeKorean(h12)} 시${min ? ` ${sinoKorean(min)} 분` : ''}`;
      })
      // 금액·포인트·거리: 한자어
      .replace(new RegExp(`\\+\\s*${NUM}\\s*P\\b`, 'g'), (_, n: string) => `${sinoKorean(num(n))} 포인트 적립`)
      .replace(new RegExp(`-\\s*${NUM}\\s*P\\b`, 'g'), (_, n: string) => `${sinoKorean(num(n))} 포인트 사용`)
      .replace(new RegExp(`${NUM}\\s*P\\b`, 'g'), (_, n: string) => `${sinoKorean(num(n))} 포인트`)
      .replace(new RegExp(`${NUM}\\s*원`, 'g'), (_, n: string) => `${sinoKorean(num(n))} 원`)
      .replace(new RegExp(`${NUM}\\s*(km|m)\\b`, 'g'), (_, n: string, u: string) => `${sinoKorean(num(n))} ${u === 'km' ? '킬로미터' : '미터'}`)
      .replace(new RegExp(`${NUM}\\s*분`, 'g'), (_, n: string) => `${sinoKorean(num(n))} 분`)
      // 시각·시간·사람·개수·횟수: 고유어
      .replace(new RegExp(`${NUM}\\s*(시간|시|명|개|번|잔)`, 'g'), (_, n: string, u: string) => `${nativeKorean(num(n))} ${u}`)
      // 읽으면 어색한 기호
      .replace(/\s*[·•|]\s*/g, ', ')
      .replace(/\s*(→|->)\s*/g, ', 그다음 ')
      .replace(/[「」『』“”"]/g, '')
      .replace(/\s{2,}/g, ' ')
      .trim()
  );
}

/** 긴 글을 문장 단위로 나눈다 (첫 문장부터 바로 읽기 시작해 첫 소리를 앞당긴다, D17·D21) */
export function splitForSpeech(text: string, maxChars = 80): string[] {
  const sentences = text.split(/(?<=[.?!。])\s+|\n+/).map((s) => s.trim()).filter(Boolean);
  const out: string[] = [];
  for (const s of sentences) {
    if (s.length <= maxChars) {
      out.push(s);
      continue;
    }
    let buf = '';
    for (const piece of s.split(/(?<=,)\s*/)) {
      if (buf && (buf + piece).length > maxChars) {
        out.push(buf.trim());
        buf = '';
      }
      buf += `${piece} `;
    }
    if (buf.trim()) out.push(buf.trim());
  }
  return out;
}
