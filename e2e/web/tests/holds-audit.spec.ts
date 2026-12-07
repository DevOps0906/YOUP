import { expect, test } from '@playwright/test';
import { DEMO, URLS } from './env';
import { checkinByManualQr, getJson, kioskQrPayload, loginOperator, loginYouth, useSession } from './helpers';

/**
 * 명세 11 "승인 → 감사 로그 1줄"을 보류 결정으로 확인한다.
 * 공용 시연 제안을 쓰면 한 번 승인한 뒤에는 다시 돌릴 수 없으므로, 테스트가 보류 건을 직접 만든다:
 * 같은 기기로 10분 안에 다른 사람 2명이 이미 인증했으면 세 번째는 '같은 기기' 규칙으로 보류된다(명세 07 · do_checkin).
 */
test('같은 기기 세 번째 인증은 보류 → 콘솔에서 적립 결정 → 감사 로그에 한 줄', async ({ browser, request }) => {
  const deviceId = `e2e-shared-${Date.now()}`;
  const users = [await loginYouth(request), await loginYouth(request), await loginYouth(request)];
  const held = users[2]!;

  for (const youth of users) {
    const ctx = await browser.newContext({ geolocation: DEMO.nearSite, permissions: ['geolocation'] });
    await useSession(ctx, 'youth', youth, { deviceId });
    const page = await ctx.newPage();
    await checkinByManualQr(page, await kioskQrPayload(request));
    if (youth === held) await expect(page.getByText('포인트는 적립 확인 중이에요. 확인이 끝나면 쌓여요.')).toBeVisible();
    await ctx.close();
  }

  const points = await getJson<{ holds: { id: string; amount: number; status: string }[] }>(request, '/api/me/points', held.accessToken);
  const hold = points.holds.find((h) => h.status === 'held');
  expect(hold, '세 번째 청년에게 보류 건이 있어야 한다').toBeTruthy();

  const operator = await loginOperator(request, 'manager');
  const ctx = await browser.newContext();
  await useSession(ctx, 'console', operator);
  const page = await ctx.newPage();
  await page.goto(`${URLS.console}/approvals/`);
  await page.getByRole('group', { name: '승인함 종류' }).getByRole('button', { name: /적립 보류/ }).click();

  // 보류 목록은 오래된 순 → 방금 만든 건은 마지막 줄
  const table = page.getByRole('table', { name: '적립 보류 목록' });
  const row = table.getByRole('row').last();
  await expect(row).toContainText(`${hold!.amount.toLocaleString('ko-KR')}P`);
  await row.getByRole('button', { name: '적립' }).click();
  await row.getByRole('button', { name: /적립 확인/ }).click();
  await expect(page.getByRole('status').filter({ hasText: /적립/ }).first()).toBeVisible();

  const after = await getJson<{ holds: { id: string; status: string }[] }>(request, '/api/me/points', held.accessToken);
  expect(after.holds.find((h) => h.id === hold!.id)?.status).toBe('released');

  // 감사 로그: 이 보류에 대한 결정 한 줄
  await page.goto(`${URLS.console}/audit/`);
  await page.getByLabel('동작 이름으로 찾기').fill('points.hold_decide');
  await page.getByRole('button', { name: '찾기' }).click();
  const rows = page.getByRole('table', { name: '감사 로그' }).getByRole('row').filter({ hasText: hold!.id });
  await expect(rows).toHaveCount(1);
  await expect(rows.first()).toContainText('points.hold_decide');
  await ctx.close();
});
