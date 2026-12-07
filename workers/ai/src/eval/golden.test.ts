import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { loadFixtureNotices } from '../jobs/collect';
import { parseNotice } from '../jobs/notice';
import { extractJson } from '../providers/llm';
import { COLLECT_PROMPT_VERSION, ruleCollect, validateCollect } from '../prompts/collect';
import { PREVIEW_PROMPT_VERSION, rulePreview, validatePreview } from '../prompts/preview';
import { RECOMMEND_PROMPT_VERSION, ruleRecommend, validateRecommend, type RecommendInput } from '../prompts/recommend';

interface GoldenCase {
  id: string;
  task: 'recommend' | 'preview' | 'collect';
  expect: 'pass' | 'fallback';
  expectError?: string;
  notice?: number;
  /** 골든 셋 안에 적은 원문(인젝션 사례 등). 있으면 notice보다 우선 */
  rawNotice?: string;
  expectNote?: string;
  expectTitle?: string;
  output?: unknown;
  rawText?: string;
}

const golden = JSON.parse(readFileSync(new URL('./golden.json', import.meta.url), 'utf8')) as {
  promptVersions: Record<'collect' | 'preview' | 'recommend', string>;
  recommendFixture: RecommendInput;
  cases: GoldenCase[];
};
const notices = loadFixtureNotices();

function judge(c: GoldenCase) {
  const output = c.rawText !== undefined ? extractJson(c.rawText) : c.output;
  const rawText = c.rawNotice ?? notices[c.notice ?? 0]!.rawText;
  if (c.task === 'recommend') return validateRecommend(output, golden.recommendFixture.candidates);
  if (c.task === 'preview') return validatePreview(output, rawText);
  return validateCollect(output, parseNotice(rawText));
}

describe('골든 셋', () => {
  it('30건 이상 · 프롬프트 버전이 코드와 같다 (바꾸면 골든 셋도 다시 확인)', () => {
    expect(golden.cases.length).toBeGreaterThanOrEqual(30);
    expect(new Set(golden.cases.map((c) => c.id)).size).toBe(golden.cases.length);
    expect(golden.promptVersions).toEqual({
      collect: COLLECT_PROMPT_VERSION,
      preview: PREVIEW_PROMPT_VERSION,
      recommend: RECOMMEND_PROMPT_VERSION,
    });
  });

  it.each(golden.cases.map((c) => [c.id, c] as const))('%s', (_id, c) => {
    const v = judge(c);
    if (c.expect === 'pass') {
      expect(v).toMatchObject({ ok: true });
      if (v.ok && 'notes' in v) {
        if (c.expectNote) expect(v.notes).toContain(c.expectNote);
        if (c.expectTitle) expect(v.value.title).toBe(c.expectTitle);
      }
    } else {
      expect(v.ok).toBe(false);
      if (!v.ok && c.expectError) expect(v.errors).toContain(c.expectError);
    }
  });

  it('규칙 기반 대체 결과는 언제나 검증을 통과한다', () => {
    const picks = ruleRecommend(golden.recommendFixture);
    expect(picks.map((p) => p.id)).toEqual(['e1', 'e3', 'e2']);
    expect(validateRecommend({ picks }, golden.recommendFixture.candidates).ok).toBe(true);
    for (const n of notices) {
      const parsed = parseNotice(n.rawText);
      expect(validatePreview(rulePreview(parsed), n.rawText)).toMatchObject({ ok: true });
      expect(validateCollect(ruleCollect(parsed), parsed)).toMatchObject({ ok: true });
    }
  });
});
