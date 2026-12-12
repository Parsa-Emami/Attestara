import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { comparePassports, comparisonSummary } from '../../apps/web/src/lib/passportComparison.ts';

const fixture = JSON.parse(await readFile(new URL('../fixtures/attestara/C19/expected.json', import.meta.url)));
const digest = 'sha256:' + '0'.repeat(64);

test('equal passport claims produce an empty comparison regardless of JSON key order', () => {
  const same = Object.fromEntries(Object.entries(structuredClone(fixture)).reverse());
  assert.deepEqual(comparisonSummary(fixture, same), {
    schema_version: 1, viewer_assessment: 'unverified', change_count: 0,
    fields: [], warnings_changed: false, evidence: [],
  });
});

test('evidence is matched by path, including repeated digests, and sorted without locale rules', () => {
  const original = fixture.evidence_digest;
  const next = {
    ...fixture,
    evidence_references: [
      { path: 'Z.json', digest: original },
      { path: 'evidence.json', digest },
    ],
  };
  const added = { path: 'Z.json', change: 'added', a: null, b: original };
  const removed = { path: 'evidence-copy.json', change: 'removed', a: original, b: null };
  const changed = { path: 'evidence.json', change: 'changed', a: original, b: digest };
  const diff = comparePassports(fixture, next);
  assert.equal(diff.count, 3);
  assert.deepEqual(diff.evidence, [added, removed, changed]);
  assert.deepEqual(comparePassports(next, fixture).evidence.map(entry => entry.change), ['removed', 'added', 'changed']);
});

test('export includes exact digest and state changes, omitting all free text and paths', () => {
  const next = {
    ...fixture,
    release_id: 'private release', source_revision: 'private revision',
    status: 'partial', verification: 'rejected', policy_decision: 'unknown',
    subject_digest: digest, evidence_digest: digest, policy_digest: digest, report_digest: digest,
    warnings: ['private warning'],
    evidence_references: [...fixture.evidence_references, { path: 'private.json', digest }],
  };
  const expected = {
    schema_version: 1, viewer_assessment: 'unverified', change_count: 11,
    fields: [
      { field: 'release_id' }, { field: 'source_revision' },
      { field: 'policy_decision', a: 'pass', b: 'unknown' },
      { field: 'status', a: 'unverified', b: 'partial' },
      { field: 'verification', a: 'unverified', b: 'rejected' },
      ...['subject_digest', 'evidence_digest', 'policy_digest', 'report_digest'].map(field => ({
        field, a: fixture[field], b: digest,
      })),
    ],
    warnings_changed: true,
    evidence: [{ change: 'added', a: null, b: digest }],
  };
  assert.deepEqual(comparisonSummary(fixture, next), expected);
  assert.equal(JSON.stringify(comparisonSummary(fixture, next)), JSON.stringify(expected));
});

test('warning edits, reordering and duplicate counts are visible even with the same reported digest', () => {
  const first = { ...fixture, warnings: ['first', 'second'] };
  for (const warnings of [['first', 'third'], ['second', 'first'], ['first', 'second', 'second']]) {
    const diff = comparePassports(first, { ...fixture, warnings });
    assert.equal(diff.count, 1);
    assert.equal(diff.warningsChanged, true);
  }
});
