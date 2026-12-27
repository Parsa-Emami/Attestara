import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile, realpath, stat, mkdir, writeFile } from 'node:fs/promises';
import { join, resolve, relative, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const root = fileURLToPath(new URL('../', import.meta.url));
const output = join(root, 'dist/pages');
const diagnostics = join(root, 'dist/pages-check');
await mkdir(diagnostics, { recursive: true });
const report = { schema_version: 1, scope: 'github-pages-static-viewer', passed: false, engine_hosted: false, public_installation_verified: false, checks: [], blockers: [] };
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml' };
const server = createServer(async (request, response) => {
  try {
    assert.ok(['GET', 'HEAD'].includes(request.method));
    const path = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
    assert.ok(path.startsWith('/Attestara/'));
    const file = await realpath(resolve(output, path.slice('/Attestara/'.length) + (path.endsWith('/') ? 'index.html' : '')));
    assert.ok(!relative(output, file).startsWith('..') && (await stat(file)).isFile());
    const bytes = await readFile(file);
    response.writeHead(200, { 'Content-Type': types[extname(file)] ?? 'application/octet-stream' });
    response.end(request.method === 'HEAD' ? undefined : bytes);
  } catch { response.writeHead(404); response.end('Not found'); }
});
let browser;
try {
  const manifest = JSON.parse(await readFile(join(output, 'manifest.webmanifest')));
  assert.equal(manifest.scope, './'); assert.equal(manifest.start_url, './'); assert.equal(manifest.icons[0].src, './icon.svg');
  const config = JSON.parse(await readFile(join(output, 'runtime-config.json'))); assert.equal(config.engineEnabled, false);
  const deployment = JSON.parse(await readFile(join(output, 'deployment.json'))); assert.equal(deployment.engine_hosted, false);
  const version = JSON.parse(await readFile(join(output, 'version.json')));
  assert.equal(version.source_commit, deployment.source_commit);
  assert.equal(version.publishes_release, false);
  assert.match(version.viewer_build, /[-+]dev\./);
  report.source_commit = deployment.source_commit;
  report.viewer_build = version.viewer_build;
  report.source_dirty = deployment.source_dirty;
  await new Promise(accept => server.listen(0, '127.0.0.1', accept));
  const origin = 'http://127.0.0.1:' + server.address().port;
  browser = await chromium.launch({ ...(process.env.WEB_TEST_CHROMIUM ? { executablePath: process.env.WEB_TEST_CHROMIUM } : {}), args: ['--no-sandbox'] });
  const page = await browser.newPage({ viewport: { width: 375, height: 812 } });
  const errors = [], requests = [], failures = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('request', request => requests.push({ url: request.url(), method: request.method() }));
  page.on('response', response => { if (response.status() >= 400) failures.push(response.url()); });
  await page.goto(origin + '/Attestara/');
  await page.getByRole('heading', { level: 1 }).waitFor();
  assert.match(await page.getByLabel('Availability').innerText(), /Online viewer/);
  assert.equal(await page.getByRole('link', { name: 'Download an example passport' }).getAttribute('href'), '/Attestara/example-passport.json');
  const versionLink = page.getByRole('link', { name: 'Viewer build metadata' });
  const versionPath = await versionLink.getAttribute('href');
  assert.equal(versionPath, '/Attestara/version.json');
  assert.equal(await versionLink.innerText(), 'Viewer build ' + version.viewer_build);
  // The evaluation form must point to the same build the reader sees in the footer.
  const form = await readFile(join(root, '.github/ISSUE_TEMPLATE/independent-evaluation.yml'), 'utf8');
  const revisionHelp = form.split('id: revision')[0];
  assert.ok(revisionHelp.includes(`](https://parsa-emami.github.io${versionPath})`), 'Missing viewer metadata link in revision help');
  assert.match(version.source_commit, /^[a-f0-9]{40}$/);
  for (const key of ['viewer_build', 'source_commit', 'git rev-parse HEAD']) {
    assert.ok(revisionHelp.includes('`' + key + '`'), 'Missing revision guidance for ' + key);
  }
  await page.getByRole('link', { name: 'Passport', exact: true }).click();
  await page.getByRole('button', { name: 'Load example', exact: true }).focus();
  const requestsBeforeExample = requests.length;
  await page.keyboard.press('Enter');
  const result = page.getByRole('article', { name: 'Passport result' });
  await result.getByRole('heading', { name: 'attestara-c14-release', exact: true }).waitFor();
  assert.match(await result.innerText(), /SYNTHETIC EXAMPLE/i);
  assert.match(await result.innerText(), /Claimed policy decision: pass/);
  assert.equal(await result.getByRole('region', { name: 'Byte integrity' }).getByText('Not checked', { exact: true }).count(), 1);
  assert.equal(await result.getByRole('region', { name: 'Signer trust' }).getByText('Not checked', { exact: true }).count(), 1);
  await result.locator('h3:focus').waitFor();
  assert.equal(await page.evaluate(() => document.activeElement?.textContent), 'attestara-c14-release');
  assert.equal(requests.length, requestsBeforeExample);
  for (const width of [320, 375, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'Passport overflow at ' + width + 'px');
  }
  await page.screenshot({ path: join(diagnostics, 'passport-desktop.png'), fullPage: true });
  await page.setViewportSize({ width: 375, height: 812 });
  await result.getByRole('button', { name: 'Clear passport', exact: true }).press('Enter');
  assert.equal(await page.evaluate(() => document.activeElement?.getAttribute('aria-label')), 'Choose passport file');
  assert.equal(await result.count(), 0);

  await page.getByLabel('Choose passport file').setInputFiles(join(output, 'example-passport.json'));
  await page.getByRole('heading', { name: 'attestara-c14-release', exact: true }).waitFor();
  await page.getByText('Viewer assessment: Unverified', { exact: true }).waitFor();
  await page.getByRole('button', { name: 'Clear passport', exact: true }).click();
  await page.getByRole('link', { name: 'Workspace', exact: true }).click();
  for (const width of [320, 375, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'Workspace overflow at ' + width + 'px');
  }
  await page.screenshot({ path: join(diagnostics, 'workspace-desktop.png'), fullPage: true });
  await page.setViewportSize({ width: 375, height: 812 });
  await page.getByLabel('Choose JSON file').setInputFiles({ name: 'local-only.json', mimeType: 'application/json', buffer: Buffer.from('{"local_marker":"NEVER_UPLOAD_THIS_MARKER"}') });
  await page.getByRole('heading', { name: 'local-only.json', exact: true }).waitFor();
  assert.equal(await page.getByRole('link', { name: 'Roadmap', exact: true }).count(), 0);
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await page.goto(origin + '/Attestara/#passport');
  await page.getByLabel('Choose passport file').waitFor();
  assert.equal(await page.locator('link[rel="manifest"]').getAttribute('href'), '/Attestara/manifest.webmanifest');
  await page.getByRole('link', { name: 'User guide', exact: true }).click();
  assert.equal(new URL(page.url()).pathname, '/Attestara/guide/');
  await page.getByRole('heading', { name: /Read the claim/ }).waitFor();
  for (const colorScheme of ['light', 'dark']) {
    await page.emulateMedia({ colorScheme });
    for (const width of [320, 375, 768, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'Guide overflow at ' + colorScheme + ' ' + width + 'px');
    }
  }
  await page.screenshot({ path: join(diagnostics, 'guide.png'), fullPage: true });
  await page.getByRole('link', { name: 'Open the Passport viewer', exact: true }).click();
  await page.getByLabel('Choose passport file').waitFor();
  assert.equal(new URL(page.url()).hash, '#passport');
  assert.deepEqual(errors, []); assert.deepEqual(failures, []);
  assert.ok(requests.every(request => request.method === 'GET' && new URL(request.url).origin === origin && new URL(request.url).pathname.startsWith('/Attestara/') && !request.url.includes('/api/') && !request.url.includes('NEVER_UPLOAD_THIS_MARKER')));
  await page.screenshot({ path: join(diagnostics, 'viewer.png'), fullPage: true });
  report.checks = ['Real browser loaded the repository subpath and base-prefixed configuration/assets/manifest.', 'Existing passport import and unverified assessment, JSON preview, clear actions and direct hash navigation passed.', 'Viewer and field guide reflowed at 320/375/768/1440px. Guide round-trip and light/dark modes passed. Keyboard sample/clear and focus passed; built-in demo made no request; imported bytes stayed local.'];
  report.passed = true;
} catch (error) { report.blockers.push(error.message); }
finally {
  await browser?.close();
  if (server.listening) await new Promise(accept => server.close(accept));
  await writeFile(join(diagnostics, 'report.json'), JSON.stringify(report, null, 2) + '\n');
}
console.log(JSON.stringify(report, null, 2));
process.exitCode = report.passed ? 0 : 1;
