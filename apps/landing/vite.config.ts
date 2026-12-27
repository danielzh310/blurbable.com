import { Readable } from 'node:stream';
import { existsSync } from 'node:fs';
import { defineConfig, type Connect, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import waitlist from './api/waitlist';
import { closeDatabase } from './server/waitlist-db';
import { deploymentChecks, deploymentMode } from './server/waitlist-config';

// Keep troubleshooting details in the build log, out of client code and API responses.
if (process.env.VERCEL || process.env.VERCEL_ENV) {
  const issues = deploymentChecks();
  if (issues.length) console.warn('[waitlist] paused — ' + issues.join(' / '));
}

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

// Vite doesn't serve Vercel Functions. Use the same handler in the local preview.
const localWaitlist: Plugin = {
  name: 'local-waitlist',
  apply: 'serve',
  closeBundle: closeDatabase,
  configureServer(server) {
    server.middlewares.use('/api/waitlist', async (req, res, next) => {
      if (req.url !== '/') return next();
      try {
        const headers = new Headers();
        if (req.socket.remoteAddress) {
          headers.set('x-vercel-forwarded-for', req.socket.remoteAddress);
        }
        for (const name of ['origin', 'content-type']) {
          const value = req.headers[name];
          if (value) headers.set(name, value);
        }
        const init: RequestInit & { duplex: 'half' } = {
          method: req.method,
          headers,
          duplex: 'half',
          body:
            req.method === 'POST'
              ? (Readable.toWeb(req) as ReadableStream)
              : null,
        };
        const url = 'http://' + req.headers.host + '/api/waitlist';
        const response = await waitlist.fetch(new Request(url, init));
        res.statusCode = response.status;
        response.headers.forEach((value, name) => res.setHeader(name, value));
        res.end(await response.text());
      } catch {
        res.writeHead(400, { 'Cache-Control': 'no-store' }).end();
      }
    });
  },
};

export default defineConfig(({ isSsrBuild }) => ({
  build: isSsrBuild ? { target: 'node20', copyPublicDir: false } : {},
  define: {
    'import.meta.env.WAITLIST_MODE': JSON.stringify(deploymentMode()),
  },
  plugins: [react(), localDemo, localWaitlist],
}));
