import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

function collectDistFiles(dir, rootDir) {
  const files = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...collectDistFiles(fullPath, rootDir));
    } else {
      const rel = `/${path.relative(rootDir, fullPath).split(path.sep).join('/')}`;
      if (rel !== '/sw.js' && !rel.endsWith('.map')) {
        files.push(rel);
      }
    }
  }
  return files.sort();
}

function pwaServiceWorkerBuildPlugin() {
  return {
    name: 'pwa-service-worker-build',
    apply: 'build',
    closeBundle() {
      const distDir = path.resolve(process.cwd(), 'dist');
      const swPath = path.join(distDir, 'sw.js');
      if (!fs.existsSync(swPath)) return;

      const assets = collectDistFiles(distDir, distDir);
      const hash = createHash('sha256');
      for (const rel of assets) {
        hash.update(rel);
        hash.update(fs.readFileSync(path.join(distDir, rel.slice(1))));
      }
      const version = hash.digest('hex').slice(0, 12);

      const template = fs.readFileSync(swPath, 'utf8');
      const output = template
        .replace("const CACHE_VERSION = 'dev';", `const CACHE_VERSION = '${version}';`)
        .replace('const PRECACHE_ASSETS = [];', `const PRECACHE_ASSETS = ${JSON.stringify(assets, null, 2)};`);
      fs.writeFileSync(swPath, output, 'utf8');
    },
  };
}

export default defineConfig({
  plugins: [react(), pwaServiceWorkerBuildPlugin()],
  server: {
    port: 5173,
    proxy: {
      '/api': 'http://localhost:3000',
    },
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
  },
});
