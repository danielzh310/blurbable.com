/**
 * Publishes an explicit snapshot of apps/web into the landing's public/demo.
 * Run npm run demo:sync when app changes are ready for the landing preview.
 * Normal landing builds use the snapshot; they never copy unfinished app work.
 */
import { cp, mkdir, readFile, writeFile } from 'node:fs/promises';
import './build-icons.mjs';

const source = new URL('../../web/', import.meta.url);
const destination = new URL('../public/demo/', import.meta.url);
const files = [
  'index.html',
  'theme.js',
  'app.js',
  'icons.js',
  'styles.css',
  'loading.css',
  'device-frame.css',
  'device-frame.js',
];
const contents = Object.fromEntries(
  await Promise.all(
    files.map(async (name) => [
      name,
      await readFile(new URL(name, source), 'utf8'),
    ]),
  ),
);
const embedStyles = await readFile(
  new URL('demo-embed.css', import.meta.url),
  'utf8',
);

// The public demo must retain external scripts/styles for the strict CSP.
for (const reference of [
  'src="./theme.js"',
  'src="./app.js"',
  'src="./icons.js"',
  'href="./styles.css"',
]) {
  if (!contents['index.html'].includes(reference)) {
    throw new Error(
      `Missing demo reference: ${reference}. Review the snapshot before publishing.`,
    );
  }
}

const generatedNotice =
  'Generated from apps/web by npm run demo:sync. Edit the source, not this copy.';
contents['index.html'] = contents['index.html']
  .replace('<!doctype html>', `<!doctype html>\n<!-- ${generatedNotice} -->`)
  .replace(
    /<title>.*?<\/title>/,
    '<title>blurbable \u2014 interactive demo</title>\n    <meta name="robots" content="noindex">',
  )
  .replace(
    /(?=  <\/head>)/,
    '    <link rel="stylesheet" href="./demo-embed.css">\n',
  );

// Embed-only overrides hide development notes and distinguish a preview frame
// from the full-page mobile demo. The app source keeps its own local workbench.
contents['theme.js'] =
  'document.documentElement.dataset.embedded = String(window.self !== window.top);\n' +
  contents['theme.js'];
await mkdir(destination, { recursive: true });
for (const name of files) {
  const notice = name.endsWith('.html') ? '' : `/* ${generatedNotice} */\n`;
  await writeFile(new URL(name, destination), notice + contents[name]);
}
await writeFile(
  new URL('demo-embed.css', destination),
  `/* ${generatedNotice} */\n` + embedStyles,
);
await cp(new URL('assets/', source), new URL('assets/', destination), {
  recursive: true,
});
await cp(new URL('licenses/', source), new URL('licenses/', destination), {
  recursive: true,
});
console.log('Landing demo snapshot updated. Run npm run build to preview it.');
