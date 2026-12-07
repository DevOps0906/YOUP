import { expect, test } from '@playwright/test';
import { DEMO, URLS } from './env';
import { checkinByManualQr, getJson, kioskQrPayload, loginYouth, useSession } from './helpers';

/**
 * 명세 10 "E2E: 교환 → 패스 → 사용 처리" (수용 기준 2·3·4).
 * 포인트는 실제 적립 경로(가입 + QR 인증, DB 함수 경유)로만 모은다.
 * 서점 쿠폰(1,500P · 30일)을 교환 → 원장 −1,500 · 쿠폰 번호 · 30일 기한 → 쿠폰 패스에서 상점 PIN(시연 1234)으로 사용 처리 → 다시 쓸 수 없음.
 * 3,000P 쿠폰은 잔액이 모자라 버튼이 비활성이고 모자란 포인트(서버 shortfall)가 보인다.
 */
const BOOK = '00000000-0000-0000-0000-0000000000f5';
const BIG = '00000000-0000-0000-0000-0000000000f2';
const SHOP_PIN = '1234';

interface Nearby {
  balance: number;
  items: { couponId: string; title: string; costPoints: number; validDays: number; shortfall: number }[];
}
interface Wallet {
  balance: number;
  ledger: { amount: number; reason: string; balanceAfter: number }[];
}
interface Mine {
  items: { id: string; code: string; status: 'active' | 'used' | 'expired'; issuedAt: string; expiresAt: string; usedAt: string | null }[];
}

const won = (n: number) => n.toLocaleString('ko-KR');

test('서점 쿠폰 교환 → 쿠폰 패스 → 상점 PIN으로 사용 처리, 부족한 쿠폰은 비활성 (명세 10)', async ({ browser, request }) => {
  const youth = await loginYouth(request);
  const ctx = await browser.newContext({ geolocation: DEMO.nearSite, permissions: ['geolocation'] });
  await useSession(ctx, 'youth', youth);
  const page = await ctx.newPage();

  // 적립: QR 인증(award_points 경유)
  await checkinByManualQr(page, await kioskQrPayload(request));

  const nearby = await getJson<Nearby>(request, '/api/coupons/nearby', youth.accessToken);
  const book = nearby.items.find((i) => i.couponId === BOOK)!;
  const big = nearby.items.find((i) => i.couponId === BIG)!;
  expect(book.shortfall, `잔액 ${nearby.balance}P로 서점 쿠폰(${book.costPoints}P)을 바꿀 수 있어야 한다`).toBe(0);
  expect(big.shortfall).toBeGreaterThan(0);

  await page.goto(`${URLS.youth}/me/coupons/`);
  await expect(page.getByText('사용 가능 포인트')).toBeVisible();

  // 수용 기준 3: 잔액 부족 → 비활성 + 모자란 포인트
  const bigCard = page.getByRole('listitem').filter({ has: page.getByRole('heading', { name: big.title }) });
  await expect(bigCard.getByRole('button', { name: `${won(big.costPoints)}P로 교환` })).toBeDisabled();
  await expect(bigCard).toContainText(`${won(big.shortfall)}P가 더 있으면 교환할 수 있어요.`);

  // 수용 기준 2: 교환 (한 번 확인 후)
  const bookCard = page.getByRole('listitem').filter({ has: page.getByRole('heading', { name: book.title }) });
  await bookCard.getByRole('button', { name: `${won(book.costPoints)}P로 교환` }).click();
  await bookCard.getByRole('group', { name: `${book.title} 교환 확인` }).getByRole('button', { name: '교환하기' }).click();
  await expect(page).toHaveURL(/\/me\/coupons\/pass\/?\?id=/);
  const issueId = new URL(page.url()).searchParams.get('id')!;

  const mine = await getJson<Mine>(request, '/api/coupons/mine', youth.accessToken);
  const issue = mine.items.find((c) => c.id === issueId)!;
  expect(issue.status).toBe('active');
  expect(issue.code).toMatch(/\S{4,}/);
  const days = (Date.parse(issue.expiresAt) - Date.parse(issue.issuedAt)) / 86_400_000;
  expect(Math.round(days)).toBe(30);

  const wallet = await getJson<Wallet>(request, '/api/me/points', youth.accessToken);
  const redeemRows = wallet.ledger.filter((r) => r.reason === 'coupon_redeem');
  expect(redeemRows.map((r) => r.amount)).toEqual([-book.costPoints]);
  expect(wallet.balance).toBe(nearby.balance - book.costPoints);

  // 쿠폰 패스: 번호·상태
  await expect(page.getByRole('heading', { name: book.title })).toBeVisible();
  await expect(page.getByText(issue.code, { exact: true })).toBeVisible();
  await expect(page.getByText('사용 가능')).toBeVisible();

  // 수용 기준 4: 상점 직원 PIN → 사용 처리
  await page.getByRole('button', { name: '상점에서 확인받기' }).click();
  const sheet = page.getByRole('dialog', { name: '상점 직원 확인' });
  await expect(sheet).toBeVisible();
  await expect(sheet.getByRole('button', { name: '사용 처리' })).toBeDisabled();
  await sheet.getByLabel('상점 확인 번호').fill(SHOP_PIN);
  await sheet.getByRole('button', { name: '사용 처리' }).click();
  await expect(sheet).toBeHidden();
  await expect(page.getByText('사용 처리됐어요')).toBeVisible();
  await expect(page.getByText(/에 사용했어요\. 다시 쓸 수 없어요\.$/)).toBeVisible();
  await expect(page.getByRole('button', { name: '상점에서 확인받기' })).toHaveCount(0);

  const after = await getJson<Mine>(request, '/api/coupons/mine', youth.accessToken);
  const used = after.items.find((c) => c.id === issueId)!;
  expect(used.status).toBe('used');
  expect(used.usedAt).toBeTruthy();

  // 다시 쓰기: api도 거절
  const reuse = await request.post(`${URLS.api}/api/coupons/${issueId}/use`, {
    data: { pin: SHOP_PIN },
    headers: { authorization: `Bearer ${youth.accessToken}` },
  });
  expect(reuse.ok()).toBe(false);
  expect(await reuse.text()).toContain('COUPON_UNAVAILABLE');

  // 원장 화면: 쿠폰 교환 한 줄
  await page.goto(`${URLS.youth}/me/points/`);
  await expect(page.getByRole('listitem').filter({ hasText: '쿠폰 교환' })).toHaveCount(1);
  await ctx.close();
});
