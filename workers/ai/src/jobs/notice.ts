import { createHash } from 'node:crypto';

/**
 * 공지 원문 → 값(일시·장소·비용·신청·정원) 추출과 부담도 판정. 모두 코드(정규식)로 한다.
 * LLM은 제목 다듬기·분류·미리보기 문장만 맡고, 여기 값을 바꾸지 못한다.
 */
export const EVENT_KINDS = [
  'online',
  'exhibition',
  'performance',
  'class',
  'walk_mission',
  'book',
  'volunteer',
  'civic',
  'job_experience',
  'other',
] as const;
export type EventKind = (typeof EVENT_KINDS)[number];

export interface ParsedNotice {
  title: string;
  startsAt: string | null;
  endsAt: string | null;
  place: string | null;
  costWon: number | null;
  requiresApplication: boolean | null;
  capacity: number | null;
  durationMinutes: number | null;
  onlineUrl: string | null;
  lines: string[];
}

export interface BurdenRubric {
  talk: number;
  crowd: number;
  duration: number;
  apply: number;
}

export function normalizeText(raw: string): string {
  return raw.replace(/\r\n?/g, '\n').replace(/[ \t]+/g, ' ').trim();
}

/** 중복 제거 기준 (명세 05 수용 기준 4) */
export function contentHash(raw: string): string {
  return createHash('sha256').update(normalizeText(raw)).digest('hex');
}

function field(lines: string[], name: string): string | null {
  const re = new RegExp(`^${name}\\s*[:：]\\s*(.+)$`);
  for (const l of lines) {
    const m = re.exec(l);
    if (m?.[1]) return m[1].trim();
  }
  return null;
}

const at = (date: string, time: string) => `${date}T${time.padStart(5, '0')}:00+09:00`;
const minutesOf = (t: string) => {
  const [h = 0, m = 0] = t.split(':').map(Number);
  return h * 60 + m;
};

function parseWhen(value: string | null): { startsAt: string | null; endsAt: string | null; span: number | null } {
  if (!value) return { startsAt: null, endsAt: null, span: null };
  const dates = [...value.matchAll(/(\d{4}-\d{2}-\d{2})/g)].map((m) => m[1]!);
  const times = [...value.matchAll(/(\d{1,2}:\d{2})/g)].map((m) => m[1]!);
  const d1 = dates[0];
  if (!d1) return { startsAt: null, endsAt: null, span: null };
  const d2 = dates[1] ?? d1;
  const t1 = times[0] ?? '00:00';
  const t2 = times[1] ?? null;
  const span = t2 && d2 === d1 ? minutesOf(t2) - minutesOf(t1) : null;
  return { startsAt: at(d1, t1), endsAt: t2 ? at(d2, t2) : dates[1] ? at(d2, '23:59') : null, span: span !== null && span > 0 ? span : null };
}

function parseCost(value: string | null): number | null {
  if (!value) return null;
  const m = /(\d[\d,]*)\s*원/.exec(value);
  if (m?.[1]) return Number(m[1].replace(/,/g, ''));
  return /무료/.test(value) ? 0 : null;
}

function parseApply(value: string | null): boolean | null {
  if (!value) return null;
  if (/(필요\s*없|없이|자유\s*참여|현장\s*참여)/.test(value)) return false;
  if (/(사전|신청자|필요|선착순|접수)/.test(value)) return true;
  return null;
}

export function parseNotice(raw: string): ParsedNotice {
  const lines = normalizeText(raw)
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);
  const title = (lines[0] ?? '').replace(/^\[[^\]]*\]\s*/, '').trim();
  const when = parseWhen(field(lines, '일시'));
  const apply = field(lines, '신청');
  const text = lines.join('\n');
  const cap = /정원\s*(\d+)\s*명/.exec(text);
  const stay = /소요\s*(?:약\s*)?(\d+)\s*분/.exec(text);
  const url = field(lines, '링크');
  return {
    title,
    startsAt: when.startsAt,
    endsAt: when.endsAt,
    place: field(lines, '장소'),
    costWon: parseCost(field(lines, '비용')),
    requiresApplication: parseApply(apply),
    capacity: cap?.[1] ? Number(cap[1]) : null,
    durationMinutes: stay?.[1] ? Number(stay[1]) : when.span,
    onlineUrl: url && /^https?:\/\//.test(url) ? url : null,
    lines,
  };
}

const KIND_RULES: ReadonlyArray<[RegExp, EventKind]> = [
  [/(온라인|랜선|라이브|비대면)/, 'online'],
  [/(산책|걷기|미션)/, 'walk_mission'],
  [/(전시|기획전|갤러리)/, 'exhibition'],
  [/(공연|음악회|콘서트|연주|연극)/, 'performance'],
  [/(낭독|독서|책|북토크)/, 'book'],
  [/(봉사)/, 'volunteer'],
  [/(클래스|만들기|강좌|워크숍|공방)/, 'class'],
  [/(주민|참여예산|시민)/, 'civic'],
  [/(직업|진로|인턴)/, 'job_experience'],
];

export function ruleKind(n: Pick<ParsedNotice, 'title' | 'onlineUrl'>): EventKind {
  if (n.onlineUrl) return 'online';
  return KIND_RULES.find(([re]) => re.test(n.title))?.[1] ?? 'other';
}

/** 부담도 루브릭: 항목별 0~2 (말할 일 · 인원 · 시간 · 신청) */
export function burdenRubric(n: ParsedNotice): BurdenRubric {
  const text = n.lines.join('\n');
  const talk = /(토론|발표|팀|조별)/.test(text) ? 2 : /(자기소개|인사|대화|질문)/.test(text) ? 1 : 0;
  const crowd = n.capacity === null ? 1 : n.capacity <= 10 ? 0 : n.capacity <= 30 ? 1 : 2;
  const duration = n.durationMinutes === null ? 1 : n.durationMinutes <= 60 ? 0 : n.durationMinutes <= 120 ? 1 : 2;
  const apply = n.requiresApplication === null ? 1 : n.requiresApplication ? (/(선발|면접)/.test(text) ? 2 : 1) : 0;
  return { talk, crowd, duration, apply };
}

export function burdenScore(r: BurdenRubric): number {
  return r.talk + r.crowd + r.duration + r.apply;
}

/** 단계 판정: 온라인 0 · 부담도 ≤2 → 1 · ≤4 → 2 · 그 위 3 */
export function stageFor(kind: EventKind, score: number): number {
  if (kind === 'online') return 0;
  return score <= 2 ? 1 : score <= 4 ? 2 : 3;
}
