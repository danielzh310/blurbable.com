/**
 * Publishes an explicit snapshot of apps/web into the landing's public/demo.
 * Run npm run demo:sync when app changes are ready for the landing preview.
 * Normal landing builds use the snapshot; they never copy unfinished app work.
 */
import { cp, mkdir, readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { format, resolveConfig } from 'prettier';
import './build-icons.mjs';

const source = new URL('../../web/', import.meta.url);
const destination = new URL('../public/demo/', import.meta.url);
// Only these runtime folders are published. Workspace config and local tooling stay private.
const folders = [
  'data',
  'features',
  'preview',
  'shared',
  'shell',
  'assets',
  'licenses',
];
// Assemble static HTML at sync time so opening the demo never fetches partials.
const template = await readFile(new URL('shell/document.html', source), 'utf8');
let html = template;
for (const [marker, indent, file] of template.matchAll(
  /^( *)<!-- include (features\/[\w/-]+\.html) -->$/gm,
)) {
  const fragment = await readFile(new URL(file, source), 'utf8');
  html = html.replace(marker, () =>
    fragment
      .trimEnd()
      .split(/\r?\n/)
      .map((line) => indent + line)
      .join('\n'),
  );
}
html = html.replace(
  '<!doctype html>',
  '<!doctype html>\n<!-- Generated from shell/document.html and features/. Edit those sources. -->',
);
// Keep the assembled workbench consistent with its source fragments.
const workbench = new URL('index.html', source);
await writeFile(
  workbench,
  await format(html, { ...(await resolveConfig(workbench)), parser: 'html' }),
);
const embedStyles = await readFile(
  new URL('demo-embed.css', import.meta.url),
  'utf8',
);

// Leave local tools and authoring notes out of the published document.
let snapshot = html
  .replace(/ *<aside class="notes">[\s\S]*?<\/aside>\r?\n/, '')
  .replace(/^ *<!--(?! Blurbable ©).*?-->\r?\n/gm, '')
  .replace('href="./index.html"', 'href="/demo"')
  .replace('<div class="workbench">', '<div class="workbench" data-nosnippet>')
  .replace(
    /<title>.*?<\/title>/,
    `<title>try the blurbable demo – chats, events and blurbs</title>
    <meta name="description" content="try blurbable in your browser. explore sample group chats, plan an event and write a short blurb. no account needed." />
    <link rel="canonical" href="https://www.blurbable.com/demo" />
    <link rel="icon" type="image/png" href="/favicon/blurbable.png" />
    <meta property="og:title" content="try the blurbable demo" />
    <meta property="og:description" content="explore group chats, plan an event and write a blurb. no account needed." />
    <meta property="og:type" content="website" />
    <meta property="og:url" content="https://www.blurbable.com/demo" />
    <meta property="og:image" content="https://www.blurbable.com/favicon/blurbable.png" />`,
  )
  .replace(
    /(?= {2}<\/head>)/,
    '    <link rel="stylesheet" href="./demo-embed.css">\n' +
      '    <script defer src="/demo-analytics.js"></script>\n',
  );

await mkdir(destination, { recursive: true });
for (const folder of folders) {
  await cp(new URL(folder + '/', source), new URL(folder + '/', destination), {
    recursive: true,
    filter: (path) => !String(path).endsWith('.html'),
  });
}

// Only the published preview hides the workbench and uses the landing's outer bezel.
const theme = await readFile(new URL('shell/theme.js', source), 'utf8');
await writeFile(
  new URL('shell/theme.js', destination),
  'document.documentElement.dataset.embedded = String(window.self !== window.top);\n' +
    theme,
);
await writeFile(new URL('demo-embed.css', destination), embedStyles);
for (const file of ['app.js', 'styles.css']) {
  await cp(new URL(file, source), new URL(file, destination));
}

// Version the HTML entry assets so a cached script cannot initialize an old layout.
for (const [, file] of snapshot.matchAll(
  /(?:src|href)="\.\/([^"?]+\.(?:js|css))"/g,
)) {
  const bytes = await readFile(new URL(file, destination));
  const revision = createHash('sha256')
    .update(bytes)
    .digest('hex')
    .slice(0, 12);
  snapshot = snapshot.replace(`"./${file}"`, `"./${file}?v=${revision}"`);
}
// Both /demo and /demo/ must load the same files, without a permissive <base>.
snapshot = snapshot.replace(/(src|href)="\.\//g, '$1="/demo/');
await writeFile(new URL('index.html', destination), snapshot);
console.log('Landing demo snapshot updated. Run npm run build to preview it.');
