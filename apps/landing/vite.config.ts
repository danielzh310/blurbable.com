import { Readable } from 'node:stream';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import waitlist from './api/waitlist';
import { closeDatabase } from './server/waitlist-db';
import { deploymentChecks, deploymentMode } from './server/waitlist-config';

// Keep troubleshooting details in the build log, out of client code and API responses.
if (process.env.VERCEL || process.env.VERCEL_ENV) {
  const issues = deploymentChecks();
  if (issues.length) console.warn('[waitlist] paused — ' + issues.join(' / '));
}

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

export default defineConfig({
  define: {
    'import.meta.env.WAITLIST_MODE': JSON.stringify(deploymentMode()),
  },
  plugins: [react(), localWaitlist],
});
