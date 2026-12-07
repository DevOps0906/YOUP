import { expect, test } from '@playwright/test';
import { URLS } from './env';
import { uniqueAccount } from './helpers';

/** 명세 01 "카카오 테스트 계정 가입 → 원장 1줄" (실계정 전까지는 mock 로그인 화면으로) */
test('카카오 테스트 계정으로 가입하면 가입 포인트가 원장에 한 줄 쌓인다', async ({ page }) => {
  await page.goto(`${URLS.youth}/signup/`);
  await expect(page.getByText('테스트 로그인')).toBeVisible();
  await page.getByRole('button', { name: '카카오로 시작하기' }).click();
  await page.getByLabel('테스트 계정 이름').fill(uniqueAccount('e2esignup'));
  await page.getByLabel('닉네임 (선택)').fill('이투이');
  await page.getByRole('button', { name: '테스트 계정으로 시작하기' }).click();

  await expect(page.getByText('가입을 환영해요')).toBeVisible();
  await expect(page.getByText('가입 포인트가 적립됐어요.')).toBeVisible();

  await page.goto(`${URLS.youth}/me/points/`);
  const ledger = page.getByRole('region', { name: /내역|원장|적립/ }).getByRole('listitem');
  await expect(ledger).toHaveCount(1);
  await expect(ledger.first()).toContainText('가입');
});

test('운영자 테스트 로그인 후 현황이 열린다 (명세 11 골격)', async ({ page }) => {
  await page.goto(`${URLS.console}/login/`);
  await page.getByLabel('테스트 계정 이름').fill(uniqueAccount('e2eop'));
  await page.getByRole('button', { name: /로그인|들어가기|시작/ }).click();
  await expect(page).toHaveURL(`${URLS.console}/`);
  await expect(page.getByRole('heading', { name: '현황' })).toBeVisible();
});
