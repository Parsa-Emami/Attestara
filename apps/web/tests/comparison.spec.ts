import { expect, test } from '@playwright/test';
import { readFile } from 'node:fs/promises';

const fixture = JSON.parse(await readFile(new URL('../../../tests/fixtures/attestara/C19/expected.json', import.meta.url), 'utf8'));
const file = (value: unknown) => ({
  name: 'private-file.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(value)),
});

test('keyboard demo compares the bundled passports locally and clears both selections', async ({ page }) => {
  await page.goto('/#passport');
  const example = page.getByRole('button', { name: 'Load example' });
  await example.waitFor();
  const requests: string[] = [];
  page.on('request', request => requests.push(request.url()));
  await example.press('Enter');
  await page.getByRole('button', { name: 'Compare examples' }).press('Enter');
  const comparison = page.getByRole('region', { name: 'Passport comparison' });
  await expect(comparison.getByRole('heading', { name: '2 changes' })).toBeFocused();
  await expect(comparison).toContainText('Both passports are unverified');
  await expect(comparison.getByText('Passport digest')).toBeVisible();
  await expect(comparison.getByText('evidence-copy.json')).toBeVisible();
  await expect(comparison.getByText('removed')).toBeVisible();
  await expect(page.getByText('Not checked', { exact: true })).toHaveCount(2);
  await comparison.getByRole('button', { name: 'Clear comparison' }).press('Enter');
  await expect(page.getByLabel('Choose second passport')).toBeFocused();
  await expect(comparison.locator('.file-button')).toHaveCSS('outline-style', 'solid');
  await expect(page.getByRole('table')).toBeVisible();
  await page.getByRole('button', { name: 'Compare examples' }).press('Enter');
  await page.getByRole('button', { name: 'Clear passport' }).press('Enter');
  await expect(comparison).toHaveCount(0);
  await expect(page.getByLabel('Choose passport file')).toBeFocused();
  expect(requests).toEqual([]);
});

test('two files show exact changes and export a deterministic summary without private text', async ({ page }) => {
  await page.goto('/#passport');
  const first = page.getByLabel('Choose passport file');
  await first.waitFor();
  const effects: string[] = [];
  page.on('request', request => effects.push(request.url()));
  page.on('pageerror', error => effects.push(error.message));
  await first.setInputFiles(file(fixture));
  const digest = 'sha256:' + 'a'.repeat(64);
  const warning = '<img src="/private-warning" onerror="alert(1)">';
  const next = {
    ...fixture, release_id: 'private'.repeat(250), source_revision: 'private revision',
    subject_digest: digest, policy_decision: 'fail', warnings: [warning],
    evidence_references: [...fixture.evidence_references, { path: 'private.json', digest }],
  };
  await page.getByLabel('Choose second passport').setInputFiles(file(next));
  const comparison = page.getByRole('region', { name: 'Passport comparison' });
  await expect(comparison.getByRole('heading', { name: '6 changes' })).toBeFocused();
  const row = comparison.locator('.change-row').filter({ hasText: 'Subject digest' });
  await expect(row.locator('code')).toHaveText([fixture.subject_digest, digest]);
  await expect(comparison.getByText(warning)).toBeVisible();
  await expect(page.locator('main img, main script')).toHaveCount(0);
  for (const width of [320, 375, 800, 1440]) {
    await page.setViewportSize({ width, height: 800 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  }
  async function download() {
    const pending = page.waitForEvent('download');
    await comparison.getByRole('button', { name: 'Export JSON summary' }).click();
    const result = await pending;
    expect(result.suggestedFilename()).toBe('attestara-comparison.json');
    return readFile(await result.path(), 'utf8');
  }
  const summary = await download();
  expect(await download()).toBe(summary);
  expect(summary).not.toContain('private');
  expect(JSON.parse(summary)).toMatchObject({
    viewer_assessment: 'unverified', change_count: 6, warnings_changed: true,
    fields: [
      { field: 'release_id' }, { field: 'source_revision' },
      { field: 'policy_decision', a: 'pass', b: 'fail' },
      { field: 'subject_digest', a: fixture.subject_digest, b: digest },
    ],
    evidence: [{ change: 'added', a: null, b: digest }],
  });
  expect(effects).toEqual([]);
  expect(await page.evaluate(() => localStorage.length + sessionStorage.length)).toBe(0);
});

test('same file, rejected replacement and retry keep the correct claims visible', async ({ page }) => {
  await page.goto('/#passport');
  const first = page.getByLabel('Choose passport file');
  await first.setInputFiles(file(fixture));
  const choose = page.getByLabel('Choose second passport');
  await choose.setInputFiles(file(fixture));
  await expect(page.getByRole('heading', { name: 'No changes' })).toBeFocused();
  await page.getByLabel('Replace second passport').setInputFiles(file({ ...fixture, verification: 'verified' }));
  await expect(page.getByRole('alert')).toContainText('valid version 1');
  await expect(page.getByText('Export JSON summary')).toHaveCount(0);
  await expect(page.getByRole('heading', { name: fixture.release_id })).toBeVisible();
  await choose.setInputFiles({ ...file(fixture), buffer: Buffer.alloc(1048577) });
  await expect(page.getByRole('alert')).toContainText('preview limit');
  await choose.setInputFiles(file({ ...fixture, policy_decision: 'unknown' }));
  await expect(page.getByRole('heading', { name: '1 change' })).toBeVisible();
  await first.setInputFiles(file(fixture));
  await expect(choose).toBeVisible();
  await expect(page.getByText('Export JSON summary')).toHaveCount(0);
});

test('late callbacks after cancellation or changing the first passport cannot restore a comparison', async ({ page }) => {
  await page.goto('/#passport');
  const example = page.getByRole('button', { name: 'Load example' });
  await example.click();
  await page.evaluate(() => {
    const read = FileReader.prototype.readAsText;
    FileReader.prototype.readAsText = function (...args) {
      Reflect.set(window, 'flushRead', () => new Promise<void>(resolve => {
        this.addEventListener('loadend', () => resolve(), { once: true });
        read.apply(this, args);
      }));
    };
  });
  for (const action of [page.getByRole('button', { name: 'Cancel comparison' }), example]) {
    await page.getByLabel('Choose second passport').setInputFiles(file(fixture));
    await expect(page.getByText('Reading second passport…')).toBeVisible();
    await action.press('Enter');
    await page.evaluate(() => Reflect.get(window, 'flushRead')());
    await expect(page.getByText('Export JSON summary')).toHaveCount(0);
    await expect(page.getByRole('table')).toBeVisible();
  }
});
