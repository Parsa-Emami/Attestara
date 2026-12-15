import assert from 'node:assert/strict';
import { test } from 'node:test';
import { validateRuntimeConfig } from '../../apps/web/src/lib/runtime-config.mjs';

const config = { projectId: 'attestara', apiBasePath: '/api', engineEnabled: false, maxPreviewBytes: 1048576 };
const validate = value => validateRuntimeConfig(value, 'attestara');

test('public runtime config returns a frozen, detached contract', () => {
  const input = { ...config };
  const result = validate(input);
  assert.deepEqual(result, config);
  assert.notEqual(result, input);
  assert.ok(Object.isFrozen(result));
  input.maxPreviewBytes = 1;
  assert.equal(result.maxPreviewBytes, config.maxPreviewBytes);
});

test('public runtime config accepts the exact byte limits', () => {
  for (const maxPreviewBytes of [1, 1048576]) {
    assert.equal(validate({ ...config, maxPreviewBytes }).maxPreviewBytes, maxPreviewBytes);
  }
});

test('public runtime config requires all and only its own declared fields', () => {
  for (const field of Object.keys(config)) {
    const missing = { ...config };
    delete missing[field];
    assert.throws(() => validate(missing), /Missing public configuration field/);
  }
  assert.throws(() => validate({ ...config, undeclared: true }), /Unknown public configuration field/);
});

test('public runtime config rejects invalid shapes, values, and coercion', () => {
  for (const input of [null, undefined, [], 'attestara', 1]) {
    assert.throws(() => validate(input), /Configuration must be an object/);
  }
  for (const projectId of [42, ['attestara'], 'Attestara', 'different-project']) {
    assert.throws(() => validate({ ...config, projectId }), /Project configuration mismatch/);
  }
  for (const apiBasePath of ['https://example.com/api', '//example.com/api', '/api/', null]) {
    assert.throws(() => validate({ ...config, apiBasePath }), /same-origin/);
  }
  for (const engineEnabled of [true, 0, 'false', undefined]) {
    assert.throws(() => validate({ ...config, engineEnabled }), /has not been enabled/);
  }
  for (const maxPreviewBytes of [0, 1048577, 1.5, Infinity, NaN, '1', undefined]) {
    assert.throws(() => validate({ ...config, maxPreviewBytes }), /Preview limit/);
  }
});
