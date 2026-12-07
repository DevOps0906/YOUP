import { expect, type APIRequestContext, type BrowserContext, type Page } from '@playwright/test';
import { DEMO, URLS } from './env';

/**
 * 도우미: 로그인은 api의 mock 로그인으로 토큰을 받아 localStorage에 넣는다(화면 로그인은 auth.spec에서 따로 확인).
 * 계정 이름은 매번 새로 만들어 테스트끼리 겹치지 않게 한다.
 */
export interface LoginResult {
  accessToken: string;
  expiresAt: string;
  userId: string;
  mode: 'mock';
  isNewUser: boolean;
  signupPoints: number;
}

let seq = 0;
export function uniqueAccount(prefix: string): string {
  seq += 1;
  return `${prefix}${Date.now().toString(36)}${seq}`.slice(0, 30);
}

async function postJson<T>(request: APIRequestContext, path: string, data: unknown, token?: string): Promise<T> {
  const res = await request.post(`${URLS.api}${path}`, {
    data,
    headers: token ? { authorization: `Bearer ${token}` } : undefined,
  });
  expect(res.ok(), `${path} → ${res.status()} ${await res.text()}`).toBeTruthy();
  return (await res.json()) as T;
}

export async function getJson<T>(request: APIRequestContext, path: string, token?: string, headers: Record<string, string> = {}): Promise<T> {
  const res = await request.get(`${URLS.api}${path}`, {
    headers: { ...headers, ...(token ? { authorization: `Bearer ${token}` } : {}) },
  });
  expect(res.ok(), `${path} → ${res.status()} ${await res.text()}`).toBeTruthy();
  return (await res.json()) as T;
}

export function loginYouth(request: APIRequestContext, account = uniqueAccount('e2e')): Promise<LoginResult> {
  return postJson(request, '/api/auth/mock/login', { provider: 'kakao', account });
}

export function loginOperator(request: APIRequestContext, orgRole: 'admin' | 'manager' | 'viewer' = 'manager'): Promise<LoginResult> {
  // 운영자 mock 계정은 시연 기관(DEMO.org)에 붙는다. 계정은 고정해도 된다(읽기·결정만 함).
  return postJson(request, '/api/auth/mock/operator', { account: `e2e-${orgRole}`, orgRole });
}

/** 페이지가 열리기 전에 세션(과 기기 ID)을 심는다 */
export async function useSession(
  context: BrowserContext,
  app: 'youth' | 'console',
  login: LoginResult,
  opts: { deviceId?: string } = {},
): Promise<void> {
  const key = app === 'youth' ? 'youp.youth.session' : 'youp.console.session';
  const value = JSON.stringify({ accessToken: login.accessToken, expiresAt: login.expiresAt, userId: login.userId, mode: login.mode });
  await context.addInitScript(
    ([k, v, deviceId]) => {
      window.localStorage.setItem(k, v);
      if (deviceId) window.localStorage.setItem('youp.deviceId', deviceId);
    },
    [key, value, opts.deviceId ?? ''] as const,
  );
}

/** 현장 QR 화면이 그리는 것과 같은 내용(1분마다 바뀜) */
export async function kioskQrPayload(request: APIRequestContext): Promise<string> {
  const qr = await getJson<{ payload: string }>(request, `/api/kiosk/qr-token?site=${DEMO.site}`, undefined, { 'x-kiosk-key': DEMO.kioskKey });
  return qr.payload;
}

/**
 * 청년 앱 QR 인증 화면에서 "QR 내용 직접 입력"으로 인증 요청까지 보낸다 (카메라 대신).
 * 카메라가 없으면 화면이 입력칸을 바로 보여 주고, 있으면 버튼을 눌러 연다. 위치는 컨텍스트의 geolocation.
 */
export async function submitManualQr(page: Page, payload: string): Promise<void> {
  await page.goto(`${URLS.youth}/checkin/`);
  await expect(page.getByText('위치 확인됨')).toBeVisible();
  const input = page.getByRole('textbox', { name: 'QR 내용 직접 입력' });
  const open = page.getByRole('button', { name: 'QR 내용 직접 입력' });
  await expect(input.or(open).first()).toBeVisible();
  if (!(await input.isVisible())) await open.click();
  // 느린 개발 서버(CI)에서는 카메라 확인이 끝나며 입력칸이 다시 그려져 넣은 값이 지워질 수 있다 → 버튼이 켜질 때까지 다시 넣는다
  const submit = page.getByRole('button', { name: '인증하기' });
  await expect(async () => {
    await input.fill(payload);
    await expect(submit).toBeEnabled({ timeout: 1_000 });
  }).toPass({ timeout: 15_000 });
  await submit.click();
}

/** 인증이 성공해 출석 도장 화면으로 넘어갈 때까지 */
export async function checkinByManualQr(page: Page, payload: string): Promise<void> {
  await submitManualQr(page, payload);
  await expect(page).toHaveURL(/\/checkin\/attendance/);
}

/** 인증 실패 안내 카드 (Next.js 경로 안내용 role=alert는 빼고) */
export function failurePanel(page: Page) {
  return page.locator('section[role="alert"]');
}
