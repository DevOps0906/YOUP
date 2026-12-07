import { expect, test } from '@playwright/test';
import { URLS } from './env';
import { getJson, loginOperator, useSession } from './helpers';

/**
 * 명세 12 "E2E: 리포트 PDF 생성".
 * PDF는 별도 라이브러리 없이 /reports의 ‘인쇄 · PDF로 저장’(브라우저 인쇄, `@media print`)으로 만든다(명세 12 구현 메모).
 * → 버튼이 window.print()를 부르는지, 인쇄 화면에서 사이드바·조작 버튼이 빠지는지, 그 화면으로 PDF가 실제로 만들어지는지 확인한다.
 * 5명 미만 값은 화면에서 ‘—’로 보이고, 리포트에 이름·연락처가 없는지도 본다.
 */
interface KCountMeasure {
  ratePct: number | null;
}
interface ReportResponse {
  month: string;
  orgName: string;
  measures: { firstWithin30d: KCountMeasure; nextStage: KCountMeasure; afterReward: KCountMeasure };
  funnel: { key: string; label: string; users: number | null }[];
  stages: { stage: number; participants: number | null; checkins: number | null }[];
  draft: string[];
}

test('성과 리포트를 열고 ‘인쇄 · PDF로 저장’ → 인쇄 화면에서 조작부가 빠진 PDF가 만들어진다 (명세 12)', async ({ browser, request }) => {
  const operator = await loginOperator(request, 'manager');
  const month = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit' }).format(new Date()).slice(0, 7);
  const report = await getJson<ReportResponse>(request, `/api/admin/reports?month=${month}`, operator.accessToken);
  expect(report.month).toBe(month);

  const ctx = await browser.newContext();
  await useSession(ctx, 'console', operator);
  // 실제 인쇄 대화상자는 막고, 몇 번 불렸는지만 센다
  await ctx.addInitScript(() => {
    (window as unknown as { __printCalls: number }).__printCalls = 0;
    window.print = () => {
      (window as unknown as { __printCalls: number }).__printCalls += 1;
    };
  });
  const page = await ctx.newPage();
  await page.goto(`${URLS.console}/reports/`);

  // 수용 기준 1: 측정 ①②③ · 참여 흐름 · 단계별 참여 · 요약 초안
  await expect(page.getByRole('heading', { name: '성과 리포트' })).toBeVisible();
  const measures = page.getByRole('region', { name: '측정 지표' });
  await expect(measures).toContainText('① 30일 안 첫 참여');
  await expect(measures).toContainText('② 다음 단계로 간 비율');
  await expect(measures).toContainText('③ 보상 끝난 뒤 이어진 참여');
  const funnel = page.getByRole('list', { name: '참여 흐름' });
  await expect(funnel.getByRole('listitem')).toHaveCount(report.funnel.length);
  await expect(page.getByRole('heading', { name: '단계별 참여' })).toBeVisible();
  await expect(page.getByRole('heading', { name: '요약 초안' })).toBeVisible();
  for (const line of report.draft) await expect(page.getByText(line, { exact: true })).toBeVisible();

  // 5명 미만 숨김: api가 null로 준 값은 화면에서 ‘—’
  for (const [i, row] of report.funnel.entries()) {
    const item = funnel.getByRole('listitem').nth(i);
    if (row.users === null) await expect(item).toContainText('—');
    else await expect(item).toContainText(`${row.users.toLocaleString('ko-KR')}명`);
  }
  await expect(page.getByText('5명 미만이라 숨긴 값이에요', { exact: false })).toBeVisible();

  // 인쇄 버튼 → window.print 한 번
  const printButton = page.getByRole('button', { name: '인쇄 · PDF로 저장' });
  await expect(printButton).toBeEnabled();
  await printButton.click();
  expect(await page.evaluate(() => (window as unknown as { __printCalls: number }).__printCalls)).toBe(1);

  // 인쇄 화면: 사이드바·조작 버튼은 빠지고 리포트 본문은 남는다
  await page.emulateMedia({ media: 'print' });
  await expect(page.getByRole('navigation', { name: '콘솔 메뉴' })).toBeHidden();
  await expect(printButton).toBeHidden(); // 달 선택과 같은 `print:hidden` 묶음
  await expect(measures).toBeVisible();
  await expect(page.getByRole('heading', { name: '요약 초안' })).toBeVisible();

  // 그 인쇄 화면으로 PDF 생성 (Chrome 헤드리스의 ‘PDF로 저장’과 같은 경로)
  const pdf = await page.pdf({ format: 'A4', printBackground: true });
  expect(pdf.subarray(0, 5).toString('latin1')).toBe('%PDF-');
  expect(pdf.length).toBeGreaterThan(5_000);

  // 리포트에 개인 식별 정보 없음: 운영자 계정 이름·청년 ID 꼴이 본문에 없다
  const body = await page.locator('.yp-report').innerText();
  expect(body).not.toMatch(/U-[0-9A-F]{4}/);
  expect(body).not.toMatch(/01[016789]-?\d{3,4}-?\d{4}/);
  await ctx.close();
});

test('‘승인하고 기관에 제출’ → L2 승인 기록이 감사 로그에 남고 PDF 인쇄 창이 열린다 (명세 12 수용 기준 2)', async ({ browser, request }) => {
  const operator = await loginOperator(request, 'manager');
  const month = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit' }).format(new Date()).slice(0, 7);

  const ctx = await browser.newContext();
  await useSession(ctx, 'console', operator);
  await ctx.addInitScript(() => {
    (window as unknown as { __printCalls: number }).__printCalls = 0;
    window.print = () => {
      (window as unknown as { __printCalls: number }).__printCalls += 1;
    };
  });
  const page = await ctx.newPage();
  await page.goto(`${URLS.console}/reports/`);
  await expect(page.getByRole('heading', { name: '요약 초안' })).toBeVisible();

  await page.getByRole('button', { name: '승인하고 기관에 제출' }).click();
  const confirm = page.getByRole('group', { name: '제출 확인' });
  await expect(confirm).toContainText('L2 승인');
  await confirm.getByRole('button', { name: '승인하고 제출' }).click();

  await expect(page.getByRole('status').filter({ hasText: '승인하고 기관에 제출했어요' })).toBeVisible();
  expect(await page.evaluate(() => (window as unknown as { __printCalls: number }).__printCalls)).toBe(1);

  const after = await getJson<{ submittedAt: string | null }>(request, `/api/admin/reports?month=${month}`, operator.accessToken);
  expect(after.submittedAt).not.toBeNull();
  const audit = await getJson<{ items: { action: string; level: string; targetId?: string | null }[] }>(
    request,
    '/api/admin/audit?q=report.submit',
    operator.accessToken,
  );
  expect(audit.items.some((r) => r.action === 'report.submit' && r.level === 'L2')).toBe(true);
  await ctx.close();
});
