// @ts-check

const publicFields = ['projectId', 'apiBasePath', 'engineEnabled', 'maxPreviewBytes'];

/**
 * @typedef {Readonly<{
 *   projectId: string,
 *   apiBasePath: '/api',
 *   engineEnabled: false,
 *   maxPreviewBytes: number
 * }>} RuntimeConfig
 */

/**
 * Validate the public runtime document before React starts. Use an explicit
 * projection so the returned contract contains only normalized public fields.
 * @param {unknown} value
 * @param {string} expectedProjectId
 * @returns {RuntimeConfig}
 */
export function validateRuntimeConfig(value, expectedProjectId) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new Error('Configuration must be an object.');
  }
  if (Object.keys(value).some(key => !publicFields.includes(key))) {
    throw new Error('Unknown public configuration field.');
  }
  if (publicFields.some(key => !Object.hasOwn(value, key))) {
    throw new Error('Missing public configuration field.');
  }

  const { projectId, apiBasePath, engineEnabled, maxPreviewBytes } =
    /** @type {Record<string, unknown>} */ (value);
  if (typeof projectId !== 'string' || !/^[a-z][a-z0-9-]{1,63}$/.test(projectId) || projectId !== expectedProjectId) {
    throw new Error('Project configuration mismatch.');
  }
  if (apiBasePath !== '/api') {
    throw new Error('Only the same-origin /api path is supported.');
  }
  if (engineEnabled !== false) {
    throw new Error('Engine integration has not been enabled in this release.');
  }
  if (typeof maxPreviewBytes !== 'number' || !Number.isSafeInteger(maxPreviewBytes) || maxPreviewBytes < 1 || maxPreviewBytes > 1048576) {
    throw new Error('Preview limit must be 1 to 1048576 bytes.');
  }
  return Object.freeze({ projectId, apiBasePath, engineEnabled, maxPreviewBytes });
}
