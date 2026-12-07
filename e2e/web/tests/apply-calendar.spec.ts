import { expect, test, type Page } from '@playwright/test';
import { URLS } from './env';
import { getJson, loginYouth, useSession, type LoginResult } from './helpers';

/**
 * 명세 06 "E2E: 신청 → 캘린더 점선" (수용 기준 3·4).
 * 시연 행사 「4인 드로잉 클래스」(d2, 2단계 · 신청 필요 · 오늘+5일)를 이동 비용 화면에서 신청한다.
 * 테스트마다 새 사용자를 만들어 다른 테스트의 신청과 겹치지 않는다.
 */
const EVENT_ID = '00000000-0000-0000-0000-0000000000d2';

interface ApplicationList {
  items: { eventId: string; status: 'applied' | 'cancelled' | 'attended'; eventDate: string | null }[];
}

async function applyFromCostScreen(page: Page): Promise<void> {
  await page.goto(`${URLS.youth}/event/cost/?id=${EVENT_ID}`);
  await page.getByRole('button', { name: '신청하기' }).click();
  await expect(page).toHaveURL(/\/event\/applied\/?\?id=/);
  await expect(page.getByRole('heading', { name: '신청했어요' })).toBeVisible();
}

async function myApplication(request: Parameters<typeof loginYouth>[0], youth: LoginResult) {
  const list = await getJson<ApplicationList>(request, '/api/applications', youth.accessToken);
  return list.items.find((a) => a.eventId === EVENT_ID);
}

test('신청하기 → 신청 완료 화면, 하루 전까지 취소하면 불이익 없이 취소된다 (명세 06)', async ({ browser, request }) => {
  const youth = await loginYouth(request);
  const ctx = await browser.newContext();
  await useSession(ctx, 'youth', youth);
  const page = await ctx.newPage();

  await applyFromCostScreen(page);
  await expect(page.getByText('내 정보 캘린더에 점선으로 표시돼요.', { exact: false })).toBeVisible();
  const applied = await myApplication(request, youth);
  expect(applied?.status).toBe('applied');
  expect(applied?.eventDate, '캘린더 점선 날짜').toBeTruthy();

  // 취소는 확인 시트를 한 번 거친다 (수용 기준 4)
  await page.getByRole('button', { name: '신청 취소' }).click();
  const sheet = page.getByRole('dialog', { name: '신청을 취소할까요?' });
  await expect(sheet).toBeVisible();
  await expect(sheet).toContainText('불이익이 없어요');
  await sheet.getByRole('button', { name: '신청 취소하기' }).click();
  await expect(sheet).toBeHidden();
  expect((await myApplication(request, youth))?.status).toBe('cancelled');
  await ctx.close();
});

test('신청한 날짜가 내 정보 캘린더에 점선(신청함)으로 표시된다 (명세 06)', async ({ browser, request }) => {
  // 알려진 미구현: MeScreen은 출석(attended) 표시만 넘기고 신청 목록(applied)을 캘린더에 넣지 않는다
  // (명세 06 구현 메모 "남은 일: 내 정보 캘린더 점선 연결"). 구현되면 이 줄을 지운다.
  test.fail(true, '내 정보 캘린더 점선 연결 미구현 (명세 06 남은 일)');

  const youth = await loginYouth(request);
  const ctx = await browser.newContext();
  await useSession(ctx, 'youth', youth);
  const page = await ctx.newPage();
  await applyFromCostScreen(page);

  const eventDate = (await myApplication(request, youth))!.eventDate!.slice(0, 10);
  const [, month, day] = eventDate.split('-').map(Number);

  await page.goto(`${URLS.youth}/me/`);
  const calendar = page.getByRole('region', { name: '출석 캘린더' });
  await expect(calendar.getByRole('button', { name: '이전 달' })).toBeVisible();
  // 행사가 다음 달이면 한 달 넘겨 본다 (다음 달 버튼이 꺼져 있으면 그대로 — 아래 확인에서 실패로 드러난다)
  const dayCell = calendar.getByRole('button', { name: new RegExp(`^${month}월 ${day}일(,|$)`) });
  const next = calendar.getByRole('button', { name: '다음 달' });
  if ((await dayCell.count()) === 0 && (await next.isEnabled())) await next.click();
  await expect(dayCell).toBeVisible();
  const cell = calendar.getByRole('button', { name: new RegExp(`^${month}월 ${day}일(, 오늘)?, 신청함$`) });
  await expect(cell, { message: '신청한 날 칸이 ‘신청함’으로 표시된다' }).toBeVisible({ timeout: 5_000 });
  await expect(cell).toHaveClass(/border-dashed/);
  await ctx.close();
});
