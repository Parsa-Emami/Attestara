import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const file = path => readFileSync(new URL('../../' + path, import.meta.url));
const guide = file('site/guide/index.html').toString();
const css = file('site/guide/guide.css').toString();
const readme = file('README.md').toString();

test('field guide keeps the local trust boundary and safe relative subpath', () => {
  assert.match(guide, /href="\.\.\/#passport"/);
  assert.match(guide, /href="\.\/guide\.css"/);
  assert.match(guide, /default-src 'none'/);
  assert.match(guide, /Not checked/);
  assert.match(guide, /Unverified/);
  assert.doesNotMatch(guide, /<(?:script|iframe|form)\b|\son[a-z]+\s*=/i);
  assert.match(css, /:focus-visible/);
  assert.match(css, /prefers-color-scheme:light/);
});

test('README has an accessible product capture with a recorded hash and byte budget', () => {
  const capture = file('docs/media/passport-preview.webp');
  const provenance = file('docs/media/README.md').toString();
  assert.ok(capture.length <= 50 * 1024);
  assert.equal(capture.toString('ascii', 8, 12), 'WEBP');
  assert.ok(provenance.includes(createHash('sha256').update(capture).digest('hex')));
  assert.match(readme, /src="docs\/media\/passport-preview\.webp"[^>]+alt="[^"]+"/);
});
