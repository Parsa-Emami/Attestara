import { defineConfig } from 'vite';
import { fileURLToPath } from 'node:url';

const target = process.env.ATTESTARA_WEB_TARGET ?? 'local';
if (!['local', 'github-pages'].includes(target)) throw new Error('Unsupported web build target');

const viewerBuild = target === 'github-pages' ? (process.env.ATTESTARA_VIEWER_BUILD || '') : '';
if (target === 'github-pages' && !/^\d+\.\d+\.\d+[-+]dev\.\d+\.g[0-9a-f]{12}$/.test(viewerBuild)) {
  throw new Error('Build the static viewer with scripts/build-pages.mjs and full Git history');
}

export default defineConfig({
  root: fileURLToPath(new URL('.', import.meta.url)),
  base: target === 'github-pages' ? '/Attestara/' : '/',
  define: {
    __ATTESTARA_STATIC_PAGES__: JSON.stringify(target === 'github-pages'),
    __ATTESTARA_VIEWER_BUILD__: JSON.stringify(viewerBuild),
  },
  server: { host: '127.0.0.1', port: 5173, strictPort: true },
  build: {
    outDir: fileURLToPath(new URL('../../dist/web', import.meta.url)),
    emptyOutDir: true,
    sourcemap: false,
    target: 'es2022',
  },
});
