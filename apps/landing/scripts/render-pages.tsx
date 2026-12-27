import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { renderToStaticMarkup } from 'react-dom/server';
import App from '../src/app/App';
import { origin, pagePath, pages, type PublicPage } from '../src/app/pages';

// Reuse the client build's versioned assets and the real React page content.
// The browser mounts the interactive app over this static first response.
const template = await readFile('dist/index.html', 'utf8');
const paths = ['/demo'];
for (const page of Object.keys(pages) as PublicPage[]) {
  const path = pagePath(page);
  paths.push(path);
  const url = origin + path;
  const { title, description } = pages[page];
  const metadata = renderToStaticMarkup(
    <>
      <title>{title}</title>
      <meta name="description" content={description} />
      <link rel="canonical" href={url} />
      <meta property="og:url" content={url} />
      <meta property="og:title" content={title} />
      <meta property="og:description" content={description} />
    </>,
  );
  const content = renderToStaticMarkup(<App initialPage={page} />);
  const html = template
    .replace('<title>blurbable</title>', () => metadata)
    .replace('<div id="root"></div>', () => `<div id="root">${content}</div>`);
  if (!html.includes(metadata) || !html.includes('<h1')) {
    throw new Error('Missing metadata or page content for ' + path);
  }
  const dir = page === 'home' ? 'dist' : 'dist' + path;
  await mkdir(dir, { recursive: true });
  await writeFile(dir + '/index.html', html);
}

// Include only public, canonical URLs. Email actions and local tools stay out.
const entries = paths
  .sort()
  .map((path) => `  <url><loc>${origin}${path}</loc></url>`);
await writeFile(
  'dist/sitemap.xml',
  `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${entries.join('\n')}
</urlset>
`,
);
console.log('Generated sitemap for ' + paths.length + ' public pages.');
