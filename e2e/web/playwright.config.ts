import { defineConfig } from '@playwright/test';
import { URLS } from './tests/env';

/**
 * 웹 E2E (기획서 3-3 `e2e/web` · 명세별 "테스트 — E2E").
 * api는 메모리 DB(DB_MODE=memory, PGlite)·mock 로그인으로 띄운다 → 외부 DB·실계정 없이 돈다.
 * 로컬에서 같은 포트에 개발 서버가 이미 떠 있으면 그대로 쓴다(CI에서는 새로 띄운다).
 * 브라우저는 설치된 Chrome(channel: 'chrome')을 쓴다 — 별도 브라우저 내려받기 없음.
 */
const reuse = !process.env.CI;

export default defineConfig({
  testDir: './tests',
  // 메모리 DB는 연결이 하나라 동시에 많이 두드리면 느려진다. 테스트마다 새 사용자를 만들어 서로 겹치지 않는다.
  workers: 1,
  fullyParallel: false,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    channel: 'chrome',
    locale: 'ko-KR',
    timezoneId: 'Asia/Seoul',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  webServer: [
    {
      command: 'pnpm --filter @youp/api dev',
      url: `${URLS.api}/healthz`,
      env: { DB_MODE: 'memory' },
      reuseExistingServer: reuse,
      timeout: 180_000,
    },
    {
      command: 'pnpm --filter @youp/youth dev',
      url: URLS.youth,
      env: { NEXT_PUBLIC_API_URL: URLS.api },
      reuseExistingServer: reuse,
      timeout: 180_000,
    },
    {
      command: 'pnpm --filter @youp/console dev',
      url: URLS.console,
      env: { NEXT_PUBLIC_API_URL: URLS.api },
      reuseExistingServer: reuse,
      timeout: 180_000,
    },
  ],
});
