import { expect, test } from '@playwright/test';
import { URLS } from './env';
import { getJson, loginYouth, useSession } from './helpers';

/**
 * 명세 05 "E2E: 원문 블록에 편집 컨트롤 없음" (수용 기준 1·2).
 * 시연 행사 「동네의 기억」(d1)의 현장 미리보기를 연다:
 * ‘원문 그대로’(일시·장소·비용)와 ‘AI 요약’ 4문항이 나뉘어 보이고, 원문 블록에는 입력칸·편집 버튼이 없다.
 * 요약 문장의 ‘근거 보기’를 누르면 원문 문장과 출처 링크가 열린다.
 */
const EVENT_ID = '00000000-0000-0000-0000-0000000000d1';

interface PreviewDetail {
  event: { title: string; costWon: number };
  preview: { evidence: Record<string, { quote: string; url?: string | null }> } | null;
}

test('현장 미리보기: 원문 블록은 읽기 전용이고, AI 요약 4문항은 근거와 함께 보인다 (명세 05)', async ({ browser, request }) => {
  const youth = await loginYouth(request);
  const detail = await getJson<PreviewDetail>(request, `/api/events/${EVENT_ID}/preview`, youth.accessToken);
  expect(detail.preview, '시연 행사 d1에는 미리보기가 있다').not.toBeNull();

  const ctx = await browser.newContext();
  await useSession(ctx, 'youth', youth);
  const page = await ctx.newPage();
  await page.goto(`${URLS.youth}/event/?id=${EVENT_ID}`);
  await expect(page.getByRole('heading', { name: detail.event.title })).toBeVisible();

  // 1) 원문 블록: 일시·장소·비용이 보이고 ‘수정 불가’ 표시, 편집 컨트롤은 하나도 없다
  const raw = page.getByRole('region', { name: '원문 그대로' });
  await expect(raw).toBeVisible();
  await expect(raw.getByText('수정 불가')).toBeVisible();
  for (const label of ['일시', '장소', '비용']) await expect(raw.getByText(label, { exact: true })).toBeVisible();
  await expect(raw.getByRole('textbox')).toHaveCount(0);
  await expect(raw.getByRole('spinbutton')).toHaveCount(0);
  await expect(raw.getByRole('combobox')).toHaveCount(0);
  await expect(raw.getByRole('checkbox')).toHaveCount(0);
  await expect(raw.getByRole('button')).toHaveCount(0);
  await expect(raw.locator('input, textarea, select, [contenteditable]:not([contenteditable="false"])')).toHaveCount(0);

  // 2) AI 요약 4문항은 원문 블록과 따로 있다
  const ai = page.getByRole('region', { name: '가기 전에 궁금한 4가지' });
  await expect(ai.getByText('AI 요약')).toBeVisible();
  const items = ai.getByRole('listitem');
  await expect(items).toHaveCount(4);
  for (const label of ['들어갈 때', '걸리는 시간', '사람 수', '말할 일']) await expect(ai.getByText(label, { exact: true })).toBeVisible();

  // 3) ‘근거 보기’ → 원문 문장 + 출처 링크 (수용 기준 2)
  const entry = items.filter({ hasText: '들어갈 때' });
  const evidence = detail.preview!.evidence.entry!;
  await expect(entry.getByText(evidence.quote, { exact: false })).toBeHidden();
  await entry.getByRole('button', { name: '근거 보기' }).click();
  await expect(entry.getByRole('button', { name: '근거 닫기' })).toHaveAttribute('aria-expanded', 'true');
  await expect(entry.getByText(evidence.quote, { exact: false })).toBeVisible();
  if (evidence.url) await expect(entry.getByRole('link', { name: '원문 출처 열기' })).toHaveAttribute('href', evidence.url);

  await ctx.close();
});
