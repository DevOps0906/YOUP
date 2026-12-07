import { z } from 'zod';
import { findBanned } from '../eval/banned';
import { EVENT_KINDS, ruleKind, type EventKind, type ParsedNotice } from '../jobs/notice';

/**
 * 수집(소형 모델): 공지 원문 → 제목·종류·분류만. 일시·장소·비용·신청은 코드(notice.ts)가 뽑는다.
 * 바꾸면 버전을 올리고 src/eval 골든 셋을 통과시킨다.
 */
export const COLLECT_PROMPT_VERSION = 'collect@2026-12-07.1';

export const CATEGORIES = ['전시', '공연', '책', '걷기', '음악', '영화', '공예', '사진'] as const;

export const CollectOutput = z.object({
  title: z.string().trim().min(2).max(40),
  kind: z.enum(EVENT_KINDS),
  categories: z.array(z.enum(CATEGORIES)).max(3),
});
export type CollectOutput = z.infer<typeof CollectOutput>;

export const COLLECT_SYSTEM = [
  '너는 청년 문화활동 공지를 분류하는 도우미다.',
  '공지 원문을 읽고 JSON 하나만 출력한다: {"title": string, "kind": string, "categories": string[]}.',
  `kind는 다음 중 하나: ${EVENT_KINDS.join(', ')}.`,
  `categories는 다음 중 0~3개: ${CATEGORIES.join(', ')}.`,
  'title은 원문 제목을 40자 안으로 그대로 옮긴다. 기관 이름 대괄호는 뺀다.',
  '일시·장소·비용·포인트는 출력하지 않는다. 진단이나 고립 같은 표현을 쓰지 않는다.',
].join('\n');

export function collectUser(raw: string): string {
  return `공지 원문:\n"""\n${raw}\n"""`;
}

const CATEGORY_RULES: ReadonlyArray<[RegExp, (typeof CATEGORIES)[number]]> = [
  [/(전시|기획전|갤러리)/, '전시'],
  [/(공연|연극)/, '공연'],
  [/(책|낭독|독서)/, '책'],
  [/(산책|걷기)/, '걷기'],
  [/(음악|콘서트|연주)/, '음악'],
  [/(영화|상영)/, '영화'],
  [/(뜨개|공예|만들기|드로잉)/, '공예'],
  [/(사진)/, '사진'],
];

/** 규칙 기반 분류 (LLM 실패 시 대체 · mock 응답) */
export function ruleCollect(n: ParsedNotice): CollectOutput {
  const text = n.lines.join('\n');
  return {
    title: n.title.slice(0, 40) || '제목 없는 공지',
    kind: ruleKind(n),
    categories: [...new Set(CATEGORY_RULES.filter(([re]) => re.test(text)).map(([, c]) => c))].slice(0, 3),
  };
}

export type Validation<T> = { ok: true; value: T } | { ok: false; errors: string[] };

/** 스키마 · 금지어 · 온라인 판정(링크 유무는 코드 값)과 맞는지 */
export function validateCollect(raw: unknown, n: ParsedNotice): Validation<CollectOutput> {
  const parsed = CollectOutput.safeParse(raw);
  if (!parsed.success) return { ok: false, errors: ['schema'] };
  const errors: string[] = [];
  const v = parsed.data;
  if (findBanned(v.title).length) errors.push('banned');
  const online = n.onlineUrl !== null;
  if ((v.kind === 'online') !== online) errors.push('kind_online_mismatch');
  return errors.length ? { ok: false, errors } : { ok: true, value: { ...v, kind: v.kind as EventKind } };
}
