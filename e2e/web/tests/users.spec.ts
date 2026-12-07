import { expect, test } from '@playwright/test';
import { URLS } from './env';
import { loginOperator, loginYouth, useSession } from './helpers';

/** 콘솔 ‘유저 관리’: 운영자는 역할별 명단, 청년은 익명 ID(U-XXXX)만 — 닉네임이 보이면 안 된다 */
test('유저 관리: 역할별로 운영자·청년 명단을 보고, 청년은 익명 ID로만 보인다', async ({ browser, request }) => {
  const youthAccount = `e2e-users-${Date.now()}`;
  await loginYouth(request, youthAccount); // 이 기관 생활권 청년 1명 이상
  const viewer = await loginOperator(request, 'viewer');
  const operator = await loginOperator(request, 'admin');

  const ctx = await browser.newContext();
  await useSession(ctx, 'console', operator);
  const page = await ctx.newPage();
  await page.goto(`${URLS.console}/`);
  await page.getByRole('navigation', { name: '콘솔 메뉴' }).getByRole('link', { name: '유저 관리' }).click();
  await expect(page.getByRole('heading', { name: '유저 관리' })).toBeVisible();

  const table = page.getByRole('table', { name: '유저 목록' });
  await expect(table.getByText('(나)')).toBeVisible();

  // 보기 전용 필터 → 보기 전용 운영자만
  await page.getByRole('group', { name: '역할' }).getByRole('button', { name: /^보기 전용/ }).click();
  const viewerRows = table.locator('tbody tr');
  await expect(viewerRows.first()).toContainText('보기 전용');
  for (const text of await viewerRows.allInnerTexts()) expect(text).toContain('보기 전용');
  expect(viewer.userId).toBeTruthy();

  // 청년 필터 → U-XXXX만, 닉네임·연령대 없음
  await page.getByRole('group', { name: '역할' }).getByRole('button', { name: /^청년/ }).click();
  const youthRows = table.locator('tbody tr');
  await expect(youthRows.first()).toContainText(/U-[0-9A-F]{4}/);
  const body = await table.innerText();
  expect(body).not.toMatch(/25-29|19-24|30-34|35-39/);
  expect(body).not.toContain(youthAccount);
  await ctx.close();
});
