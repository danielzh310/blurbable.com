// Bundle the frozen public snapshot only. Keep the editable feature files and
// local development server independent of the production build.
import { build } from 'esbuild';
import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const dist = new URL('../dist/demo/', import.meta.url);
const document = new URL('index.html', dist);
let html = await readFile(document, 'utf8');

// Both modules live one level below /demo so the photo URL (../assets) and
// lazy chat import (./chat-thread.js, including retries) stay relative.
const { metafile } = await build({
  absWorkingDir: fileURLToPath(dist),
  entryPoints: [
    'app.js',
    'features/chats/chat-thread.js',
    'styles.css',
    'features/chats/chats.css',
  ],
  outdir: 'bundled',
  entryNames: '[name]',
  bundle: true,
  minify: true,
  format: 'esm',
  target: 'es2020',
  metafile: true,
});

for (const [output, { entryPoint }] of Object.entries(metafile.outputs)) {
  if (entryPoint === 'features/chats/chat-thread.js') continue;
  const reference = '/demo/' + entryPoint + '?v=';
  const start = html.indexOf(reference);
  if (start < 0) throw new Error('Missing demo entry ' + entryPoint);
  const hash = createHash('sha256')
    .update(await readFile(new URL(output, dist)))
    .digest('hex')
    .slice(0, 12);
  const oldUrl = html.slice(start, html.indexOf('"', start));
  html = html.replace(oldUrl, '/demo/' + output + '?v=' + hash);
}
await writeFile(document, html);
