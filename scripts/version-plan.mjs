import { execFileSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const stableTag = /^v(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/;
const priorities = { none: 0, patch: 1, minor: 2, major: 3 };

export function classifyCommit(subject, body = '') {
  const commit = /^(\w[\w-]*)(?:\([^()\r\n]+\))?(!)?: +\S/.exec(subject);
  const terminal = body.trimEnd().split(/\r?\n[ \t]*\r?\n/).at(-1) ?? '';
  const breakingFooter = /^BREAKING(?: CHANGE|-CHANGE):[ \t]+[^\s]/m.test(terminal);
  if (commit?.[2] || (commit && breakingFooter)) return 'major';
  if (commit?.[1] === 'feat') return 'minor';
  if (commit?.[1] === 'fix' || commit?.[1] === 'perf') return 'patch';
  return 'none';
}

function git(cwd, ...args) {
  return execFileSync('git', args, { cwd, encoding: 'utf8', maxBuffer: 32 * 1024 * 1024 }).trimEnd();
}

function numbers(tag) {
  return stableTag.exec(tag).slice(1).map(BigInt);
}

function compare(a, b) {
  const x = numbers(a), y = numbers(b);
  for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] > y[i] ? 1 : -1;
  return 0;
}

export function readVersionPlan(cwd = root) {
  if (git(cwd, 'rev-parse', '--is-shallow-repository') === 'true') {
    throw new Error('Version planning requires full Git history and tags.');
  }
  const head = git(cwd, 'rev-parse', '--verify', 'HEAD^{commit}');
  const lineage = new Set(git(cwd, 'rev-list', '--first-parent', head).split('\n'));
  const tags = git(cwd, 'for-each-ref', '--format=%(refname:short)%09%(objectname)%09%(*objectname)', 'refs/tags');
  const baselines = tags.split('\n').map(line => line.split('\t'))
    .filter(([tag, object, peeled]) => stableTag.test(tag) && lineage.has(peeled || object))
    .sort(([a], [b]) => compare(b, a));
  if (baselines.length === 0) throw new Error('No stable vMAJOR.MINOR.PATCH tag on this first-parent history.');
  const [baselineTag, object, peeled] = baselines[0];
  const baselineCommit = peeled || object;
  const entries = git(cwd, 'log', '-z', '--first-parent', '--format=%s%x00%b', `${baselineCommit}..${head}`).split('\0');
  const count = { none: 0, patch: 0, minor: 0, major: 0 };
  let bump = 'none';
  if (head !== baselineCommit) {
    for (let i = 0; i < entries.length - 1; i += 2) {
      const signal = classifyCommit(entries[i], entries[i + 1]);
      count[signal] += 1;
      if (priorities[signal] > priorities[bump]) bump = signal;
    }
  }
  const distance = Object.values(count).reduce((a, b) => a + b, 0);
  let [major, minor, patch] = numbers(baselineTag);
  if (bump === 'major') { major++; minor = 0n; patch = 0n; }
  if (bump === 'minor') { minor++; patch = 0n; }
  if (bump === 'patch') patch++;
  const candidate = bump === 'none' ? null : `${major}.${minor}.${patch}`;
  // Without an eligible commit the build changes, but no release is proposed.
  const build = `${candidate ? candidate + '-dev' : baselineTag.slice(1) + '+dev'}.${distance}.g${head.slice(0, 12)}`;
  return { schema_version: 1, source_commit: head, baseline_tag: baselineTag, baseline_commit: baselineCommit,
    release_bump: bump, candidate_version: candidate, viewer_build: build, first_parent_distance: distance,
    signal_counts: count, scope: 'development-build-metadata', publishes_release: false };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try { process.stdout.write(JSON.stringify(readVersionPlan(), null, 2) + '\n'); }
  catch (error) { console.error(error.message); process.exitCode = 1; }
}
