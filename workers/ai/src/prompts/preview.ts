import { z } from 'zod';
import { findBanned, numbersIn } from '../eval/banned';
import { normalizeText, type ParsedNotice } from '../jobs/notice';
import type { Validation } from './collect';

/**
 * 현장 미리보기(상위 모델): 4문항(입장·시간·인원·말할 일) + 문항마다 원문 인용(근거).
 * 근거 인용이 원문에 없거나, 원문에 없는 숫자를 쓰면 버린다(명세 05: 근거 없는 문장은 저장 거부).
 */
export const PREVIEW_PROMPT_VERSION = 'preview@2026-12-07.1';

export const PREVIEW_KEYS = ['entry', 'duration', 'crowd', 'talk'] as const;
export type PreviewKey = (typeof PREVIEW_KEYS)[number];

const Item = z.object({ text: z.string().trim().min(4).max(120), quote: z.string().trim().min(2).max(200) });
export const PreviewOutput = z.object({ entry: Item, duration: Item, crowd: Item, talk: Item });
export type PreviewOutput = z.infer<typeof PreviewOutput>;

export const PREVIEW_SYSTEM = [
  '너는 처음 문화활동에 가는 청년에게 현장 모습을 미리 알려 주는 도우미다.',
  '공지 원문만 근거로 네 가지를 한 문장씩 쉬운 말로 쓴다: entry(들어갈 때), duration(걸리는 시간), crowd(사람 수), talk(말할 일).',
  '각 항목에 원문에서 그대로 복사한 근거 문장 quote를 붙인다. 원문에 없는 사실·숫자는 쓰지 않는다.',
  '일시·장소·비용·포인트를 바꾸거나 새로 만들지 않는다. 고립·진단 같은 표현을 쓰지 않는다.',
  'JSON 하나만 출력한다: {"entry":{"text":"","quote":""},"duration":{...},"crowd":{...},"talk":{...}}',
].join('\n');

export function previewUser(raw: string): string {
  return `공지 원문:\n"""\n${raw}\n"""`;
}

const squash = (s: string) => normalizeText(s).replace(/\s+/g, ' ');

export function validatePreview(raw: unknown, sourceText: string): Validation<PreviewOutput> {
  const parsed = PreviewOutput.safeParse(raw);
  if (!parsed.success) return { ok: false, errors: ['schema'] };
  const source = squash(sourceText);
  const sourceNumbers = new Set(numbersIn(sourceText));
  const errors: string[] = [];
  for (const key of PREVIEW_KEYS) {
    const item = parsed.data[key];
    if (!source.includes(squash(item.quote))) errors.push(`${key}:quote_not_in_source`);
    if (findBanned(item.text).length) errors.push(`${key}:banned`);
    if (numbersIn(item.text).some((n) => !sourceNumbers.has(n))) errors.push(`${key}:number_not_in_source`);
  }
  return errors.length ? { ok: false, errors } : { ok: true, value: parsed.data };
}

function lineWith(n: ParsedNotice, re: RegExp): string | undefined {
  return n.lines.find((l) => re.test(l));
}

/** 규칙 기반 미리보기 (LLM 실패 시 대체 · mock 응답). 문장은 고정 틀, 근거는 원문 줄 그대로. */
export function rulePreview(n: ParsedNotice): PreviewOutput {
  const title = n.lines[0] ?? n.title;
  const applyLine = lineWith(n, /^신청\s*[:：]/) ?? title;
  const whenLine = lineWith(n, /소요/) ?? lineWith(n, /^일시\s*[:：]/) ?? title;
  const crowdLine = lineWith(n, /(정원|명)/) ?? title;
  const talkLine = lineWith(n, /(자기소개|인사|토론|발표|대화|채팅|해설|혼자|보기만|듣기만)/) ?? title;
  const entry =
    n.onlineUrl !== null
      ? '링크를 열면 바로 볼 수 있어요.'
      : n.requiresApplication
        ? '미리 신청한 사람만 들어가요.'
        : n.requiresApplication === false
          ? '신청 없이 바로 가면 돼요.'
          : '들어가는 방법은 원문을 확인해 주세요.';
  const duration =
    n.durationMinutes === null
      ? '머무는 시간은 원문 일정을 확인해 주세요.'
      : n.durationMinutes <= 60
        ? '한 시간 안쪽이에요.'
        : n.durationMinutes <= 120
          ? '두 시간 안쪽이에요.'
          : '두 시간 넘게 걸려요.';
  const crowd =
    n.capacity === null ? '인원은 정해져 있지 않아요.' : n.capacity <= 10 ? '열 명 안쪽의 작은 모임이에요.' : '여러 사람이 함께해요.';
  const talkText = talkLine === title ? '' : talkLine;
  const talk = /(토론|발표)/.test(talkText)
    ? '이야기를 나누는 시간이 있어요.'
    : /(자기소개|인사)/.test(talkText)
      ? '처음에 짧게 인사하는 정도예요.'
      : /(채팅 없이|해설|혼자|보기만|듣기만)/.test(talkText)
        ? '말할 일은 거의 없어요.'
        : '말할 일은 원문에 따로 없어요.';
  return {
    entry: { text: entry, quote: applyLine },
    duration: { text: duration, quote: whenLine },
    crowd: { text: crowd, quote: crowdLine },
    talk: { text: talk, quote: talkLine },
  };
}
