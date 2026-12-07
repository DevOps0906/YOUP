import { expect, test } from '@playwright/test';
import { DEMO, URLS } from './env';
import { checkinByManualQr, getJson, kioskQrPayload, loginYouth, useSession } from './helpers';

/**
 * 명세 08 "E2E: 도장 → 홈 참여 후 상태" (수용 기준 1·2 + 시안 메모 ‘홈 탭으로 가면 참여 후 첫 화면’).
 * QR 인증 → 출석 도장 → 캘린더 오늘 칸 ‘참여함’ → 같은 날 다시 누르면 ‘이미 찍었어요’ → 홈은 참여 후 상태.
 * 포인트 값은 서버 응답·원장과만 비교한다(화면이 계산하지 않는다).
 */
interface Me {
  balance: number;
  checkedInToday: boolean;
  attendedToday: boolean;
}
interface Wallet {
  balance: number;
  ledger: { amount: number; reason: string }[];
}

function todayParts(): { m: number; d: number } {
  const [, m, d] = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul' }).format(new Date()).split('-');
  return { m: Number(m), d: Number(d) };
}

test('출석 도장을 찍으면 오늘 칸이 채워지고, 다시 누르면 ‘이미 찍었어요’, 홈은 참여 후 상태 (명세 08)', async ({ browser, request }) => {
  const youth = await loginYouth(request);
  const ctx = await browser.newContext({ geolocation: DEMO.nearSite, permissions: ['geolocation'] });
  await useSession(ctx, 'youth', youth);
  const page = await ctx.newPage();

  // 참여 전 홈: 참여 후 문구가 없다
  await page.goto(`${URLS.youth}/`);
  await expect(page.getByRole('heading', { name: '오늘은 어떻게 즐기고 싶나요?' })).toBeVisible();

  await checkinByManualQr(page, await kioskQrPayload(request));
  await expect(page.getByText('참여 인증 완료')).toBeVisible();

  const { m, d } = todayParts();
  const calendar = page.getByRole('region', { name: '이번 달 출석' }).or(page.locator('section[aria-labelledby="calendar-title"]')).first();
  await expect(calendar.getByText(`${m}월 ${d}일, 오늘`, { exact: true })).toBeVisible();

  // 도장 → 적립 Hero, 오늘 칸 ‘참여함’
  await page.getByRole('button', { name: '출석 도장 찍기' }).click();
  await expect(page.getByText('출석 도장 적립')).toBeVisible();
  await expect(page.getByText('최근 7일 동안 1번 출석했어요.')).toBeVisible();
  await expect(calendar.getByText(`${m}월 ${d}일, 오늘, 참여함`, { exact: true })).toBeAttached();

  const wallet = await getJson<Wallet>(request, '/api/me/points', youth.accessToken);
  const stampRows = wallet.ledger.filter((r) => r.reason === 'attendance');
  expect(stampRows).toHaveLength(1);
  const hero = page.locator('section').filter({ hasText: '출석 도장 적립' }).last();
  await expect(hero).toContainText(`+${stampRows[0]!.amount.toLocaleString('ko-KR')}P`);

  // 같은 날 다시: 화면을 새로 열고 다시 누르면 거절 안내, 원장은 그대로 한 줄
  await page.reload();
  await page.getByRole('button', { name: '출석 도장 찍기' }).click();
  await expect(page.getByText('오늘 출석 도장은 이미 찍었어요.')).toBeVisible();
  const again = await getJson<Wallet>(request, '/api/me/points', youth.accessToken);
  expect(again.ledger.filter((r) => r.reason === 'attendance')).toHaveLength(1);

  // 홈 탭 → 참여 후 첫 화면: 문구·잔액, 도장 링크 없음
  await page.getByRole('navigation', { name: '주요 메뉴' }).getByRole('link', { name: '홈' }).click();
  await expect(page).toHaveURL(`${URLS.youth}/`);
  await expect(page.getByText('오늘 한 번 참여했어요')).toBeVisible();
  await expect(page.getByRole('heading', { name: '더 해도, 쉬어도 괜찮아요.' })).toBeVisible();
  const me = await getJson<Me>(request, '/api/me', youth.accessToken);
  expect(me.checkedInToday).toBe(true);
  expect(me.attendedToday).toBe(true);
  expect(me.balance).toBe(again.balance);
  await expect(page.getByRole('link', { name: /내 포인트/ })).toContainText(`${me.balance.toLocaleString('ko-KR')}P`);
  await expect(page.getByRole('link', { name: '오늘 출석 도장 찍기' })).toHaveCount(0);
  await expect(page.getByRole('heading', { name: '오늘은 어떻게 즐기고 싶나요?' })).toHaveCount(0);
  await ctx.close();
});
