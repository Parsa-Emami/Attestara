import assert from 'node:assert/strict';
import { requiredGatePhases } from '../../scripts/release-gate.mjs';
import { test } from 'node:test';
import { generateKeyPairSync, createHash } from 'node:crypto';
import { mkdtemp, writeFile, readFile, rm, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { assertCandidate, signChecksums, publishRelease, downloadRelease, validateManifest, createReleaseKey, digest } from '../../scripts/release-publication.mjs';

const commit = 'a'.repeat(40);
const paths = ['contracts.yml', 'runtime.yml', 'web.yml', 'release-gate.yml', 'pages.yml'];
const runs = paths.map((name, index) => ({ id: index + 1, path: '.github/workflows/' + name, head_sha: commit, head_branch: 'main', event: 'push', status: 'completed', conclusion: 'success' }));
const preparation = { id: 6, path: '.github/workflows/release.yml', head_sha: commit, head_branch: 'main', event: 'workflow_dispatch', display_title: `release ${commit} / publish=false`, status: 'completed', conclusion: 'success' };
const candidateRuns = { workflow_runs: [...runs, preparation], total_count: runs.length + 1 };
const preparedJobs = { total_count: 3, jobs: [{ name: 'prepare', conclusion: 'success' }, { name: 'publish', conclusion: 'skipped' }, { name: 'installed', conclusion: 'skipped' }] };
const preparedArtifacts = { total_count: 1, artifacts: [{ id: 42, name: `release-candidate-${commit}-6`, expired: false }] };
const report = { schema_version: 1, scope: 'release-gate', profile: 'local-cli-snapshots', passed: true, run: { id: process.env.GITHUB_RUN_ID ?? 'synthetic-c40', kind: 'github-actions' }, source: { commit }, results: { source_unchanged: true }, blockers: [], commands: requiredGatePhases.map(id => ({ id, exit_code: 0 })) };
test('C40 requires the latest successful five workflows and exact main/gate source', () => {
  const candidate = { commit, main: commit, runs, report, tagExists: false, releaseExists: false };
  assert.doesNotThrow(() => assertCandidate(candidate));
  for (const mutation of [ { main: 'b'.repeat(40) }, { runs: runs.slice(1) }, { tagExists: true }, { releaseExists: true }, { report: { ...report, source: { commit: 'b'.repeat(40) } } }, { report: { ...report, passed: false } }, { report: { ...report, commands: report.commands.slice(1) } }, { report: { ...report, commands: report.commands.map(command => ({ ...command, id: report.commands[0].id })) } }, { runs: [...runs, { ...runs[0], id: 100, conclusion: 'failure' }] }, { runs: [...runs, { ...runs[0], id: 100, status: 'in_progress' }] } ]) {
    assert.throws(() => assertCandidate({ ...candidate, ...mutation }));
  }
});

test('C40 receipts list only the workflows that satisfied the exact source gate', () => {
  const accepted = { ...runs[0], id: 50, run_attempt: 2, event: 'workflow_dispatch', html_url: 'https://github.com/Parsa-Emami/Attestara/actions/runs/50' };
  const history = [
    { ...runs[0], id: 90, head_sha: 'b'.repeat(40) },
    { ...runs[0], id: 100, event: 'pull_request' },
    { ...runs[0], id: 110, head_branch: 'develop' },
    { ...runs[0], id: 120, event: 'schedule' },
    { ...runs[0], id: '130' },
    { ...runs[0], conclusion: 'failure' },
    accepted,
    ...runs.slice(1).reverse(),
  ];
  const receipt = assertCandidate({ commit, main: commit, runs: history, report, tagExists: false, releaseExists: false });
  assert.deepEqual(receipt.map(row => row.id), [50, 2, 3, 4, 5]);
  assert.deepEqual(receipt[0], {
    id: 50, run_attempt: 2, path: '.github/workflows/contracts.yml', head_sha: commit,
    head_branch: 'main', event: 'workflow_dispatch', conclusion: 'success', url: accepted.html_url,
  });
  assert.ok(receipt.every(row => row.head_sha === commit && row.conclusion === 'success'));
});

async function fixture(t) {
  const directory = await mkdtemp(join(tmpdir(), 'attestara-c40-sign-'));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const keys = generateKeyPairSync('ed25519');
  const publicKey = Buffer.from(keys.publicKey.export({ format: 'jwk' }).x, 'base64url').toString('hex');
  const manifest = { schema_version: 1, repository: 'Parsa-Emami/Attestara', version: '1.0.0', tag: 'v1.0.0', profile: 'local-cli-snapshots', platform: 'linux-x64', signer_id: 'attestara-release-v1', public_key_hex: publicKey, fingerprint: 'sha256:' + createHash('sha256').update(Buffer.from(publicKey, 'hex')).digest('hex') };
  const files = { 'release.json': JSON.stringify({ schemaVersion: 1, sourceCommit: commit, sourceIdentity: 'sha256:' + 'c'.repeat(64), scope: manifest.profile, platform: manifest.platform }), 'sbom.cdx.json': '{}', ['attestara-' + commit + '-linux-x64.tar.gz']: 'synthetic runtime bytes; never executed', ['attestara-' + commit + '-source.tar.gz']: 'synthetic source bytes; never executed' };
  for (const [name, bytes] of Object.entries(files)) await writeFile(join(directory, name), bytes);
  const sums = Object.entries(files).map(([name, bytes]) => createHash('sha256').update(bytes).digest('hex') + '  ' + name).join('\n') + '\n';
  await writeFile(join(directory, 'SHA256SUMS.txt'), sums);
  return { directory, keys, manifest, files };
}

test('C40 signing reuses exact checksum bytes and refuses a wrong key or altered package', async t => {
  const f = await fixture(t);
  validateManifest(f.manifest);
  await assert.rejects(signChecksums({ ...f, commit, privateKey: generateKeyPairSync('ed25519').privateKey }), /key/i);
  const assessment = await signChecksums({ ...f, commit, privateKey: f.keys.privateKey });
  assert.equal(assessment.release_trusted, true);
  await assert.rejects(signChecksums({ ...f, commit, privateKey: f.keys.privateKey }), /exist/i);
  await writeFile(join(f.directory, 'sbom.cdx.json'), 'tampered');
  await assert.rejects(signChecksums({ ...f, commit, privateKey: f.keys.privateKey }));
});

test('C40 cannot publish without explicit authorization or after partial uploads', async t => {
  const f = await fixture(t);
  await signChecksums({ ...f, commit, privateKey: f.keys.privateKey });
  let writes = 0;
  const request = async (path, options = {}) => {
    if (!options.method) {
      if (path.endsWith('/branches/main')) return { commit: { sha: commit } };
      if (path.includes('/actions/runs?')) return candidateRuns;
      if (path.includes('/jobs?')) return preparedJobs;
      if (path.includes('/artifacts?')) return preparedArtifacts;
      if (path.includes('/releases?')) return [];
      return null;
    }
    writes++;
    if (path.endsWith('/releases')) return { id: 1, upload_url: 'https://uploads.github.com/repos/Parsa-Emami/Attestara/releases/1/assets{?name,label}' };
    return { digest: 'sha256:' + '0'.repeat(64), size: 0 };
  };
  await assert.rejects(publishRelease({ ...f, commit, report, request, authorized: false }));
  assert.equal(writes, 0);
  await assert.rejects(publishRelease({ ...f, commit, report, request, authorized: true }), /upload/i);
  assert.equal(writes, 2, 'failure leaves a draft and never publishes or deletes it');
});

test('C40 refuses missing, expired or incomplete preparation before creating any draft', async t => {
  const f = await fixture(t);
  await signChecksums({ ...f, commit, privateKey: f.keys.privateKey });
  for (const mutation of [
    { runs: { total_count: runs.length, workflow_runs: runs } },
    { jobs: { total_count: 2, jobs: preparedJobs.jobs.slice(0, 2) } },
    { jobs: { ...preparedJobs, jobs: preparedJobs.jobs.map(job => job.name === 'publish' ? { ...job, conclusion: 'success' } : job) } },
    { artifacts: { total_count: 0, artifacts: [] } },
    { artifacts: { total_count: 1, artifacts: [{ ...preparedArtifacts.artifacts[0], expired: true }] } },
  ]) {
    let writes = 0;
    const request = async (path, options = {}) => {
      if (options.method) { writes++; throw new Error('Unexpected write'); }
      if (path.endsWith('/branches/main')) return { commit: { sha: commit } };
      if (path.includes('/actions/runs?')) return mutation.runs ?? candidateRuns;
      if (path.includes('/jobs?')) return mutation.jobs ?? preparedJobs;
      if (path.includes('/artifacts?')) return mutation.artifacts ?? preparedArtifacts;
      if (path.includes('/releases?')) return [];
      return null;
    };
    await assert.rejects(publishRelease({ ...f, commit, report, request, authorized: true }), /preparation/i);
    assert.equal(writes, 0);
  }
});

test('C40 download refuses a draft, wrong tag/source and missing/unsafe assets before downloading', async t => {
  const f = await fixture(t);
  let downloaded = false;
  for (const release of [{ draft: true }, { draft: false, prerelease: true }, { draft: false, tag_name: 'v0' }, { draft: false, tag_name: 'v1.0.0', assets: [] }]) {
    await assert.rejects(downloadRelease({ ...f, commit, request: async () => release, fetchFile: async () => { downloaded = true; } }));
  }
  assert.equal(downloaded, false);
  assert.equal((await readFile(join(f.directory, 'release.json'), 'utf8')).includes(commit), true);
});

test('C40 complete publication and public re-download authenticate the same bytes; corrupt download fails', async t => {
  const f = await fixture(t);
  await signChecksums({ ...f, commit, privateKey: f.keys.privateKey });
  const uploaded = [];
  const release = { id: 7, draft: true, prerelease: false, tag_name: 'v1.0.0', assets: uploaded, html_url: 'https://github.com/Parsa-Emami/Attestara/releases/tag/v1.0.0' };
  let tag, published = false;
  const blobs = new Map();
  const request = async (path, options = {}) => {
    if (options.upload) {
      const name = new URL(path).searchParams.get('name');
      const asset = { id: uploaded.length + 1, name, digest: digest(options.body), size: options.body.length, state: 'uploaded', browser_download_url: 'https://github.com/Parsa-Emami/Attestara/releases/download/v1.0.0/' + name };
      uploaded.push(asset); blobs.set(asset.browser_download_url, options.body); return asset;
    }
    if (path.endsWith('/branches/main')) return { commit: { sha: commit } };
    if (path.includes('/actions/runs?')) return candidateRuns;
    if (path.includes('/jobs?')) return preparedJobs;
    if (path.includes('/artifacts?')) return preparedArtifacts;
    if (path.includes('/releases?')) return [];
    if (path.endsWith('/git/ref/tags/v1.0.0')) return tag;
    if (path.endsWith('/git/refs')) { tag = { object: { type: 'commit', sha: options.body.sha } }; return tag; }
    if (path.endsWith('/releases') && options.method === 'POST') return { ...release, upload_url: 'https://uploads.github.com/repos/Parsa-Emami/Attestara/releases/7/assets{?name,label}' };
    if (path.endsWith('/releases/7')) {
      if (options.method === 'PATCH') { published = true; release.draft = false; }
      return release;
    }
    if (path.endsWith('/releases/tags/v1.0.0')) return published ? release : null;
    throw new Error('Unexpected request');
  };
  const proof = await publishRelease({ ...f, commit, report, authorized: true, request });
  assert.equal(proof.published, true); assert.equal(uploaded.length, 6);
  assert.deepEqual(proof.candidate.workflows.map(row => row.id), [1, 2, 3, 4, 5]);
  assert.ok(proof.candidate.workflows.every(row => row.head_sha === commit && row.head_branch === 'main'));
  assert.equal(proof.candidate.preparation.run_id, preparation.id);
  const download = join(f.directory, 'download');
  const fetchFile = async (url, path) => writeFile(path, blobs.get(url), { flag: 'wx' });
  const result = await downloadRelease({ manifest: f.manifest, directory: download, commit, request, fetchFile });
  assert.equal(result.assessment.release_trusted, true);
  await assert.rejects(downloadRelease({ manifest: f.manifest, directory: join(f.directory, 'corrupt'), commit, request, fetchFile: async (url, path) => writeFile(path, 'corrupt') }), /digest/);
  const originalURL = uploaded[0].browser_download_url;
  uploaded[0].browser_download_url = 'http://127.0.0.1/private';
  await assert.rejects(downloadRelease({ manifest: f.manifest, directory: join(f.directory, 'unsafe'), commit, request, fetchFile }), /Unsafe/);
  uploaded[0].browser_download_url = originalURL;
  tag.object.sha = 'b'.repeat(40);
  await assert.rejects(downloadRelease({ manifest: f.manifest, directory: join(f.directory, 'wrong-source'), commit, request, fetchFile }), /source/);
});

test('C40 key initialization is private, external and never replaces an existing key directory', async t => {
  const parent = await mkdtemp(join(tmpdir(), 'attestara-c40-key-')); t.after(() => rm(parent, { recursive: true, force: true }));
  const directory = join(parent, 'key');
  const info = await createReleaseKey(directory, process.cwd());
  assert.match(info.public_key_hex, /^[a-f0-9]{64}$/);
  assert.equal((await stat(directory)).mode & 0o777, 0o700);
  assert.equal((await stat(join(directory, 'private.pem'))).mode & 0o777, 0o600);
  await assert.rejects(createReleaseKey(directory, process.cwd()), /exist/i);
  await assert.rejects(createReleaseKey(join(process.cwd(), 'private-key'), process.cwd()), /outside/);
});

test('C40 synthetic scenarios retain exact licensed provenance', async () => {
  const directory = new URL('../fixtures/attestara/C40/', import.meta.url);
  const provenance = JSON.parse(await readFile(new URL('provenance.json', directory)));
  assert.equal(provenance.license, 'Apache-2.0');
  for (const [name, hash] of Object.entries(provenance.files)) assert.equal(digest(await readFile(new URL(name, directory))), hash);
  const cases = JSON.parse(await readFile(new URL('cases.json', directory)));
  assert.deepEqual(cases.required_workflows, paths);
  assert.equal(cases.publication_without_authorization, 'rejected');
});
