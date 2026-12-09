import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { classifyCommit, readVersionPlan } from '../../scripts/version-plan.mjs';

function history(t, version = 'v1.4.2') {
  const cwd = mkdtempSync(join(tmpdir(), 'attestara-version-'));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  const git = (...args) => execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
  git('init', '-b', 'main');
  git('config', 'user.name', 'Version Test');
  git('config', 'user.email', 'test@example.invalid');
  git('config', 'commit.gpgsign', 'false');
  git('config', 'tag.gpgsign', 'false');
  const commit = (subject, body) => git('commit', '--allow-empty', '-m', subject, ...(body ? ['-m', body] : []));
  commit('chore: seed history');
  git('tag', '-a', version, '-m', 'stable baseline');
  return { cwd, git, commit };
}

test('classifies Conventional Commit signals, not inferred API changes', () => {
  assert.equal(classifyCommit('feat(cli): add an offline report'), 'minor');
  assert.equal(classifyCommit('perf: use a bounded reader'), 'patch');
  assert.equal(classifyCommit('fix: preserve the viewer footer'), 'patch');
  assert.equal(classifyCommit('feat(api)!: replace a contract'), 'major');
  assert.equal(classifyCommit('refactor: handle inputs', 'Long description\n\nBREAKING CHANGE: use the new format.\nCo-authored-by: Example'), 'major');
  assert.equal(classifyCommit('docs: quote an example', 'BREAKING CHANGE: old example\n\nExample description.'), 'none');
  assert.equal(classifyCommit('Signed off notes'), 'none');
});

test('no release signal means a moving build but no planned version', t => {
  const {cwd, commit} = history(t);
  const released = readVersionPlan(cwd);
  commit('docs: update help');
  const next = readVersionPlan(cwd);
  assert.equal(released.candidate_version, null);
  assert.equal(released.first_parent_distance, 0);
  assert.equal(next.candidate_version, null);
  assert.match(next.viewer_build, /^1\.4\.2\+dev\.1\.g[0-9a-f]{12}$/);
  assert.notEqual(next.source_commit, released.source_commit);
  assert.equal(next.publishes_release, false);
});

test('highest eligible signal wins, with a distinct build for every commit', t => {
  const {cwd, commit} = history(t);
  commit('fix: improve labels');
  assert.equal(readVersionPlan(cwd).candidate_version, '1.4.3');
  commit('feat: add offline comparisons');
  const minor = readVersionPlan(cwd);
  assert.match(minor.viewer_build, /^1\.5\.0-dev\.2\.g[0-9a-f]{12}$/);
  assert.equal(minor.release_bump, 'minor');
  commit('docs: add examples');
  const docs = readVersionPlan(cwd);
  assert.equal(docs.candidate_version, '1.5.0');
  assert.notEqual(docs.viewer_build, minor.viewer_build);
  commit('fix(api)!: replace the JSON contract');
  const major = readVersionPlan(cwd);
  assert.equal(major.candidate_version, '2.0.0');
  assert.deepEqual(major.signal_counts, { none: 1, patch: 1, minor: 1, major: 1 });
});

test('ignores side-branch tags, prerelease tags and merged branch implementation details', t => {
  const {cwd, git, commit} = history(t);
  git('switch', '-c', 'side');
  commit('feat(api)!: unresolved experiment');
  git('tag', 'v99.9.9');
  git('switch', 'main');
  git('merge', '--no-ff', 'side', '-m', 'fix: include reviewed implementation');
  git('tag', 'v77.0.0-rc.1');
  const plan = readVersionPlan(cwd);
  assert.equal(plan.baseline_tag, 'v1.4.2');
  assert.equal(plan.candidate_version, '1.4.3');
  assert.equal(plan.first_parent_distance, 1);
});

test('new stable tag starts a new release window; shallow history fails closed', t => {
  const {cwd, git, commit} = history(t, 'v1.9.1');
  commit('feat: add functionality');
  git('tag', 'v1.10.0');
  commit('perf: improve serial processing');
  const next = readVersionPlan(cwd);
  assert.equal(next.baseline_tag, 'v1.10.0');
  assert.equal(next.candidate_version, '1.10.1');
  git('tag', '-d', 'v1.10.0', 'v1.9.1');
  assert.throws(() => readVersionPlan(cwd), /No stable/);
  const other = mkdtempSync(join(tmpdir(), 'attestara-shallow-'));
  t.after(() => rmSync(other, { recursive: true, force: true }));
  execFileSync('git', ['clone', '--depth=1', `file://${cwd}`, other], { stdio: 'ignore' });
  assert.throws(() => readVersionPlan(other), /full Git history/);
});
