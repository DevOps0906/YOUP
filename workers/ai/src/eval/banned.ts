/**
 * 청년 화면·LLM 출력 금지어 (AGENTS.md 4장: ‘고립’·진단 표현 금지).
 * 걸리면 그 출력은 버리고 규칙 기반으로 대체한다.
 */
export const BANNED_WORDS = ['고립', '은둔', '외톨이', '우울', '진단', '치료', '환자', '부적응', '무기력', '사회성'] as const;

export function findBanned(text: string): string[] {
  return BANNED_WORDS.filter((w) => text.includes(w));
}

/** 글에 든 숫자(쉼표 제거). 예: "3,000원 · 8분" → ['3000', '8'] */
export function numbersIn(text: string): string[] {
  return [...text.matchAll(/\d[\d,]*(?:\.\d+)?/g)].map((m) => m[0].replace(/,/g, ''));
}
