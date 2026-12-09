import { test, expect } from '@playwright/test';
test('workspace, local preview and passport navigation work', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  const uploads: string[] = [];
  page.on('request', request => { if (request.method() !== 'GET') uploads.push(request.url()); });
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(page.getByLabel('Availability')).toContainText('Local engine process was healthy at the last check.');
  await expect(page.getByLabel('Availability')).toContainText('Engine 0.0.1 · go1.27.2');
  await expect(page.getByLabel('Availability')).toContainText('use the CLI for evaluation and verification');
  await page.getByLabel('Choose JSON file').setInputFiles({ name: 'example.json', mimeType: 'application/json', buffer: Buffer.from('{"review":"synthetic"}') });
  await expect(page.getByRole('status')).toContainText('example.json');
  await expect(page.getByRole('status')).toContainText('1 top-level fields');
  await page.getByRole('button', { name: 'Clear preview' }).click();
  await expect(page.getByRole('status')).toHaveCount(0);
  await page.getByLabel('Choose JSON file').setInputFiles({ name: 'bad.json', mimeType: 'application/json', buffer: Buffer.from('{') });
  await expect(page.getByRole('alert')).toContainText('valid JSON');
  await expect(page.getByRole('link', { name: 'Roadmap', exact: true })).toHaveCount(0);
  await page.getByRole('link', { name: 'Passport', exact: true }).click();
  await expect(page.getByLabel('Choose passport file')).toBeVisible();
  await page.setViewportSize({ width: 375, height: 812 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  expect(uploads).toEqual([]); expect(errors).toEqual([]);
});
test('malformed or unavailable runtime health is visible without blocking local preview', async ({ page }) => {
  for (const response of [{ status: 503, body: '{"error":"engine_unavailable"}' }, { status: 200, body: '{"status":"ok"}' }]) {
    await page.route('**/api/engine/health', route => route.fulfill({ ...response, contentType: 'application/json' }));
    await page.goto('/');
    await expect(page.getByLabel('Availability')).toContainText('Local engine was unavailable at the last check.');
    await expect(page.getByLabel('Choose JSON file')).toBeVisible();
    await page.unroute('**/api/engine/health');
  }
});
test('configuration failure blocks workspace startup', async ({ page }) => {
  await page.route('**/runtime-config.json', route => route.fulfill({ status: 200, contentType: 'application/json', body: '{"engineEnabled":true}' }));
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Workspace unavailable' })).toBeVisible();
  await expect(page.getByLabel('Choose JSON file')).toHaveCount(0);
});

test('keyboard navigation, live status and narrow reflow remain usable', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('link', { name: 'Skip to content' }).focus();
  await expect(page.getByRole('link', { name: 'Skip to content' })).toBeVisible();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Attestara' })).toBeFocused();
  await page.keyboard.press('Shift+Tab');
  await expect(page.getByRole('link', { name: 'Skip to content' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('main#content')).toBeFocused();
  await page.goto('/');
  await page.getByRole('link', { name: 'Passport', exact: true }).focus();
  await expect(page.getByRole('link', { name: 'Passport', exact: true })).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Open passport viewer', exact: true })).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Set up the local CLI', exact: true })).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.getByLabel('Choose JSON file')).toBeFocused();
  await expect(page.locator('.file-button')).toHaveCSS('outline-style', 'solid');
  await expect(page.getByLabel('Availability')).toHaveAttribute('aria-live', 'polite');
  await page.getByRole('link', { name: 'Passport', exact: true }).click();
  await expect(page.getByLabel('Choose passport file')).toBeVisible();
  for (const width of [320, 640, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  }
});
