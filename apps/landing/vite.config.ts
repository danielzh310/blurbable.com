import { existsSync } from 'node:fs';
import { defineConfig, type Connect, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

// Mirror the clean public routes when running Vite locally. The static demo
// lives in public/, so Vite's SPA fallback must not return the landing page.
const demoRoute: Connect.NextHandleFunction = (req, res, next) => {
  const url = req.url ?? '';
  const [path] = url.split('?');
  if (path === '/demo/index.html') {
    res.writeHead(308, { Location: '/demo' + url.slice(path.length) });
    res.end();
    return;
  }
  if (path === '/demo' || path === '/demo/') {
    req.url = '/demo/index.html' + url.slice(path.length);
  }
  next();
};

const localDemo: Plugin = {
  name: 'local-demo',
  configureServer(server) {
    server.middlewares.use(demoRoute);
  },
  configurePreviewServer(server) {
    server.middlewares.use(demoRoute);
    // Mirror Vercel's clean directory URLs for the generated HTML pages.
    server.middlewares.use((req, _res, next) => {
      const url = req.url ?? '';
      const [path] = url.split('?');
      if (
        /^\/[a-z-]+\/?$/.test(path) &&
        existsSync('dist' + path + '/index.html')
      ) {
        req.url =
          path.replace(/\/$/, '') + '/index.html' + url.slice(path.length);
      }
      next();
    });
  },
};

// Public checkouts can preview the form without connecting to a database.
const localPreview: Plugin = {
  name: 'waitlist-preview',
  configureServer(server) {
    server.middlewares.use('/api/waitlist', (_request, response) => {
      response.writeHead(503, {
        'Content-Type': 'application/json',
        'Cache-Control': 'no-store',
      });
      response.end(JSON.stringify({ error: 'signup_paused' }));
    });
  },
};

export default defineConfig(({ isSsrBuild }) => ({
  build: isSsrBuild ? { target: 'node20', copyPublicDir: false } : {},
  define: {
    'import.meta.env.WAITLIST_MODE': JSON.stringify(
      process.env.VERCEL_ENV === 'production' &&
        process.env.WAITLIST_MODE === 'open'
        ? 'open'
        : 'paused',
    ),
  },
  plugins: [react(), localDemo, localPreview],
}));
