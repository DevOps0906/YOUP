import { expect, test } from '@playwright/test';
import { DEMO, URLS } from './env';
import { checkinByManualQr, failurePanel, kioskQrPayload, loginOperator, loginYouth, submitManualQr, useSession } from './helpers';

/**
 * 명세 11 "앱 인증 → 콘솔 숫자 변경 (5초 안)" = 기획서 14장 M1 통과 기준(G1).
 * + 명세 07(QR 인증 → 출석 화면 자동 이동) · 08(출석 도장) · 09(어땠나요? → 다음 걸음)을 한 흐름으로.
 */
test('청년 QR 인증 → 콘솔 현황 ‘오늘 인증’이 5초 안에 오르고 ‘방금 +1’이 뜬다', async ({ browser, request }) => {
  const operator = await loginOperator(request);
  const youth = await loginYouth(request);

  // 콘솔: 현황을 먼저 열어 실시간 연결을 확인
  const consoleCtx = await browser.newContext();
  await useSession(consoleCtx, 'console', operator);
  const consolePage = await consoleCtx.newPage();
  await consolePage.goto(`${URLS.console}/`);
  await expect(consolePage.getByText('실시간으로 반영돼요')).toBeVisible();
  const tile = consolePage.getByRole('region', { name: '주요 지표' }).locator('div').filter({ hasText: 'QR 인증 완료 수' }).last();
  const before = Number((await tile.locator('p.text-kpi').innerText()).replace(/[^0-9]/g, ''));

  // 청년 앱: 행사장 근처 위치로 QR 인증
  const youthCtx = await browser.newContext({ geolocation: DEMO.nearSite, permissions: ['geolocation'] });
  await useSession(youthCtx, 'youth', youth);
  const youthPage = await youthCtx.newPage();
  const payload = await kioskQrPayload(request);
  await checkinByManualQr(youthPage, payload);
  const checkedInAt = Date.now();

  // 콘솔: 새로 고침 없이 5초 안에 숫자가 오르고 배지가 뜬다
  await expect(tile.locator('p.text-kpi')).toContainText(String(before + 1), { timeout: 5_000 });
  expect(Date.now() - checkedInAt).toBeLessThan(5_000);
  await expect(tile.getByText('방금 +1')).toBeVisible();

  // 청년 앱: 출석 도장 → 어땠나요? → 다음 걸음
  await expect(youthPage.getByText('참여 인증 완료')).toBeVisible();
  await youthPage.getByRole('button', { name: '출석 도장 찍기' }).click();
  await expect(youthPage.getByText('출석 도장 적립')).toBeVisible();
  await youthPage.getByRole('link', { name: '다음 · 어땠나요?' }).click();
  await youthPage.getByRole('radio', { name: '좋았어요' }).click();
  await youthPage.getByRole('button', { name: '남기기' }).click();
  await expect(youthPage.getByText('답해 줘서 고마워요')).toBeVisible();
  await youthPage.getByRole('button', { name: '다음 걸음 보기' }).click();
  await expect(youthPage).toHaveURL(/\/checkin\/next/);
  await expect(youthPage.getByText(/다녀온 뒤$/)).toBeVisible();

  await consoleCtx.close();
  await youthCtx.close();
});

test('같은 곳에서 두 번 인증하면 막히고 출석 도장으로 안내한다 (명세 07)', async ({ browser, request }) => {
  const youth = await loginYouth(request);
  const ctx = await browser.newContext({ geolocation: DEMO.nearSite, permissions: ['geolocation'] });
  await useSession(ctx, 'youth', youth);
  const page = await ctx.newPage();
  await checkinByManualQr(page, await kioskQrPayload(request));

  await submitManualQr(page, await kioskQrPayload(request));
  await expect(failurePanel(page)).toContainText('이미 인증했어요');
  await expect(page.getByRole('link', { name: '출석 도장 보러 가기' })).toBeVisible();
  await ctx.close();
});

test('행사장에서 멀면 인증되지 않고 현장 코드 인증을 권한다 (명세 07)', async ({ browser, request }) => {
  const youth = await loginYouth(request);
  // 스팟에서 약 1km 떨어진 곳
  const ctx = await browser.newContext({ geolocation: { latitude: 37.5104, longitude: 127.0373 }, permissions: ['geolocation'] });
  await useSession(ctx, 'youth', youth);
  const page = await ctx.newPage();
  await submitManualQr(page, await kioskQrPayload(request));
  await expect(failurePanel(page)).toContainText('행사장과 조금 떨어져 있어요');
  await expect(page.getByRole('button', { name: '현장 코드로 인증' }).first()).toBeVisible();
  await ctx.close();
});
