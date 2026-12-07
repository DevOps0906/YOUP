import { expect, test, type Page } from '@playwright/test';
import { URLS } from './env';
import { getJson, loginYouth, useSession } from './helpers';

/**
 * 명세 02 수용 기준 2 · "E2E: 방식 변경 → /today 후보 단계 범위 확인".
 * 오늘의 방식(0~3)을 고르고 ‘첫걸음 추천 받기’를 누르면 /today로 가고, 후보 단계가 고른 값 이하로 제한된다.
 */
interface RecommendItem {
  rank: number;
  event: { id: string; stage: number; title: string };
}

/** /today 화면 카드의 단계 태그(“N단계”) 숫자들 */
async function stagesOnToday(page: Page): Promise<number[]> {
  const cards = page.getByRole('main').getByRole('article');
  await expect(cards.first()).toBeVisible();
  const texts = await cards.allInnerTexts();
  return texts.map((t) => {
    const m = /([0-4])단계/.exec(t);
    expect(m, `카드에 단계 태그가 있어야 한다: ${t}`).toBeTruthy();
    return Number(m![1]);
  });
}

async function pickModeAndGo(page: Page, modeTitle: string): Promise<void> {
  await page.goto(`${URLS.youth}/`);
  const modes = page.getByRole('radiogroup', { name: '오늘의 방식' });
  await expect(modes).toBeVisible();
  const radio = modes.getByRole('radio', { name: new RegExp(modeTitle) });
  await radio.click();
  await expect(radio).toHaveAttribute('aria-checked', 'true');
  await page.getByRole('button', { name: '첫걸음 추천 받기' }).click();
  await expect(page).toHaveURL(/\/today\/?$/);
}

test('오늘의 방식 2(조금 멀리)를 고르면 /today 후보가 0~2단계로 제한된다 (명세 02)', async ({ browser, request }) => {
  const youth = await loginYouth(request);
  const ctx = await browser.newContext();
  await useSession(ctx, 'youth', youth);
  const page = await ctx.newPage();

  await pickModeAndGo(page, '조금 멀리 가 볼래요');

  // 저장값 확인 (낙관적 갱신이 서버에 반영됐는지)
  const prefs = await getJson<{ todayMode: number }>(request, '/api/profile', youth.accessToken);
  expect(prefs.todayMode).toBe(2);

  const stages = await stagesOnToday(page);
  expect(stages.length).toBeGreaterThan(0);
  for (const s of stages) expect(s).toBeLessThanOrEqual(2);

  const rec = await getJson<{ items: RecommendItem[] }>(request, '/api/recommend', youth.accessToken);
  expect(rec.items.length).toBeGreaterThan(0);
  for (const item of rec.items) expect(item.event.stage, item.event.title).toBeLessThanOrEqual(2);
  await ctx.close();
});

test('오늘의 방식 0(집에서 가볍게)으로 바꾸면 /today 후보는 0단계만 남는다 (명세 02)', async ({ browser, request }) => {
  const youth = await loginYouth(request);
  const ctx = await browser.newContext();
  await useSession(ctx, 'youth', youth);
  const page = await ctx.newPage();

  // 먼저 넓게(3) 골랐다가 0으로 바꾼다 → 마지막 선택이 상한이 된다
  await pickModeAndGo(page, '사람들과 함께');
  await pickModeAndGo(page, '집에서 가볍게');

  const prefs = await getJson<{ todayMode: number }>(request, '/api/profile', youth.accessToken);
  expect(prefs.todayMode).toBe(0);

  const stages = await stagesOnToday(page);
  expect(stages.length).toBeGreaterThan(0);
  for (const s of stages) expect(s).toBe(0);
  await ctx.close();
});
