import path from 'node:path';
import react from '@vitejs/plugin-react';
import type { Plugin } from 'vite';
import { defineConfig } from 'vitest/config';
import { buildCatalog, writeCatalog } from '../scripts/build-index.mjs';

const repoRoot = path.resolve(import.meta.dirname, '..');

/** Dev only: rebuilds the catalog and reloads the page when marketplace content changes. */
function catalogWatcher(): Plugin {
  const watched = [path.join(repoRoot, '.claude-plugin'), path.join(repoRoot, 'plugins')];
  return {
    name: 'catalog-watcher',
    apply: 'serve',
    configureServer(server) {
      let timer: NodeJS.Timeout | undefined;
      server.watcher.add(watched);
      server.watcher.on('all', (_event, file) => {
        if (!watched.some((dir) => file.startsWith(dir + path.sep))) return;
        clearTimeout(timer);
        timer = setTimeout(() => {
          writeCatalog(buildCatalog({ root: repoRoot }), path.join(import.meta.dirname, 'public/catalog'));
          server.ws.send({ type: 'full-reload' });
        }, 150);
      });
    },
  };
}

/** Production only (Vite's dev client needs inline scripts): the page may talk to its own origin and nothing else. */
function contentSecurityPolicy(): Plugin {
  const policy = [
    "default-src 'none'",
    "script-src 'self'",
    "style-src 'self'",
    "font-src 'self'",
    "img-src 'self' data:",
    "connect-src 'self'",
    "base-uri 'none'",
    "form-action 'none'",
  ].join('; ');
  return {
    name: 'content-security-policy',
    apply: 'build',
    transformIndexHtml: () => [
      { tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: policy }, injectTo: 'head-prepend' },
    ],
  };
}

export default defineConfig({
  base: '/dev-digest-ai-marketplace/',
  plugins: [react(), catalogWatcher(), contentSecurityPolicy()],
  // Fonts and icons stay real files so the content security policy can remain strict.
  build: { assetsInlineLimit: 0 },
  test: { include: ['test/**/*.test.ts'] },
});
