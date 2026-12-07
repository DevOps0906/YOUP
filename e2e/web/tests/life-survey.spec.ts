import { expect, test } from '@playwright/test';
import { URLS } from './env';
import { getJson, loginYouth, useSession } from './helpers';

/**
 * 명세 03 "E2E: 설문 10문항 + 건너뛰기" (수용 기준 4).
 * 10문항을 차례로 답하되 3번(거리)·5번(시간대)은 건너뛴다 → 요약에 ‘건너뜀’, 완료하면 +300P,
 * 저장된 답에는 건너뛴 문항이 없다(서버에서 ‘상관없음’으로 처리).
 */
interface SurveyDetail {
  completed: boolean;
  reward: number;
  questions: { code: string; prompt: string; multi: boolean; options: { value: string; label: string; toggle?: boolean }[] }[];
  answers: Record<string, unknown>;
}

const SKIP = new Set(['distance', 'time_slot']);

test('생활 설문 10문항을 답하고 2문항을 건너뛰면 요약에 ‘건너뜀’, 완료 시 +300P (명세 03)', async ({ browser, request }) => {
  const youth = await loginYouth(request);
  const before = await getJson<SurveyDetail>(request, '/api/survey/life', youth.accessToken);
  expect(before.questions).toHaveLength(10);
  expect(before.completed).toBe(false);

  const ctx = await browser.newContext();
  await useSession(ctx, 'youth', youth);
  const page = await ctx.newPage();
  await page.goto(`${URLS.youth}/survey/life/`);

  for (const [i, q] of before.questions.entries()) {
    await expect(page.getByText(`${i + 1} / 10`)).toBeVisible();
    await expect(page.getByRole('heading', { name: q.prompt })).toBeVisible();
    if (SKIP.has(q.code)) {
      await page.getByRole('button', { name: '건너뛰기' }).click();
      continue;
    }
    const first = q.options.find((o) => !o.toggle)!;
    const group = page.getByRole(q.multi ? 'group' : 'radiogroup', { name: q.prompt });
    const option = group.getByRole(q.multi ? 'checkbox' : 'radio', { name: first.label });
    await option.click();
    await expect(option).toHaveAttribute('aria-checked', 'true');
    await page.getByRole('button', { name: '다음', exact: true }).click();
  }

  // 요약: 10줄, 건너뛴 2문항은 ‘건너뜀’
  await expect(page.getByText('건너뛴 문항은 ‘상관없음’으로 추천해요.', { exact: false })).toBeVisible();
  const rows = page.getByRole('listitem');
  await expect(rows).toHaveCount(10);
  for (const [i, q] of before.questions.entries()) {
    const row = rows.nth(i);
    await expect(row).toContainText(q.prompt);
    if (SKIP.has(q.code)) await expect(row).toContainText('건너뜀');
    else await expect(row).not.toContainText('건너뜀');
  }

  await page.getByRole('button', { name: `완료하고 +${before.reward}P 받기` }).click();
  await expect(page.getByText('고마워요, 추천에 바로 반영할게요.')).toBeVisible();
  await expect(page.getByRole('status').filter({ hasText: `+${before.reward}P` })).toBeVisible();

  const after = await getJson<SurveyDetail>(request, '/api/survey/life', youth.accessToken);
  expect(after.completed).toBe(true);
  for (const code of SKIP) expect(after.answers[code] ?? null, `${code}는 건너뜀 → 답 없음`).toBeNull();
  for (const q of before.questions.filter((q) => !SKIP.has(q.code))) expect(after.answers[q.code], q.code).toBeTruthy();

  // 원장: 생활 설문 적립 한 줄
  await page.goto(`${URLS.youth}/me/points/`);
  await expect(page.getByRole('listitem').filter({ hasText: '생활 설문' })).toHaveCount(1);
  await ctx.close();
});
