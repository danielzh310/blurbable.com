// Inspect the exact static payload, including copied public files. Never log
// matching content or include private identifiers in the patterns themselves.
import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';

const privateValues = Object.entries(process.env)
  .filter(
    ([name, value]) =>
      /^(?:WAITLIST_.+_SECRET|WAITLIST_TEST_RECIPIENT|POSTGRES_.+|RESEND_API_KEY|SUPABASE_.+|VERCEL_URL|VERCEL_BRANCH_URL|VERCEL_GIT_COMMIT_AUTHOR_EMAIL)$/.test(
        name,
      ) &&
      value?.length >= 10 &&
      value !== 'blurbable.contact@gmail.com',
  )
  .map(([, value]) => value);

const rules = [
  ['personal credit', /Blurbable © \d{4}(?:[–-]\d{4})? [\p{L}]/u],
  ['deployment URL', /\b[\w-]+\.(?:vercel\.app|supabase\.co|sibforms\.com)\b/i],
  [
    'local file path',
    /(?:[a-z]:\\+users\\+|\/(?:Users|home)\/)[^/\\\s]+[/\\]/i,
  ],
  ['private key', /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/],
  ['database connection', /postgres(?:ql)?:\/\/[^/\s]+@/i],
  [
    'internal settings',
    /RESEND_API_KEY|WAITLIST_\w+_SECRET|POSTGRES_URL|SUPABASE_SERVICE_ROLE_KEY|WAITLIST_TEST_RECIPIENT/,
  ],
  [
    'local tools',
    /id="next-slot"|blurbable \/ local preview|before reopening signup/i,
  ],
];

const files = await readdir('dist', { recursive: true, withFileTypes: true });
for (const file of files) {
  if (file.isDirectory()) {
    if (/^(?:tests?|__tests__|coverage|test-results)$/i.test(file.name))
      throw new Error('Test directory in public build');
    if (file.name.startsWith('.'))
      throw new Error('Hidden directory in public build');
    continue;
  }
  const path = join(file.parentPath, file.name);
  if (/(?:^|\.)(?:test|spec)\.[cm]?[jt]sx?$/i.test(file.name))
    throw new Error('Test file in public build');
  if (!file.isFile() || /^\.|\.map$|\.(?:pem|key|sql)$/i.test(file.name))
    throw new Error('Unexpected file in public build');
  const bytes = await readFile(path);
  // EXIF's binary signature ends with two null bytes.
  if (bytes.includes('Exif\0\0') || bytes.includes('XML:com.adobe.xmp'))
    throw new Error('Public build contains image metadata');
  if (privateValues.some((value) => bytes.includes(value)))
    throw new Error('Private environment value in public build');
  const text = bytes.toString('utf8');
  for (const [label, pattern] of rules) {
    if (pattern.test(text)) throw new Error('Public build contains ' + label);
  }
  // Third-party licenses include required upstream attribution.
  if (
    !path.includes('licenses') &&
    /[\w.+-]+@(?:gmail|outlook|hotmail|icloud|yahoo)\.com\b/i.test(
      text.replaceAll('blurbable.contact@gmail.com', ''),
    )
  )
    throw new Error('Unexpected personal mailbox in public build');
}
// Check the deployed documents themselves, before any client JavaScript runs.
const sitemap = await readFile('dist/sitemap.xml', 'utf8');
const urls = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
const origin = 'https://www.blurbable.com';
const titles = new Set();
const descriptions = new Set();
const links = new Set();
for (const url of urls) {
  const { pathname } = new URL(url);
  if (url !== origin + pathname || !/^\/[a-z-]*$/.test(pathname))
    throw new Error('Unexpected sitemap URL');
  const html = await readFile(join('dist', pathname, 'index.html'), 'utf8');
  const title = html.match(/<title>([^<]+)<\/title>/)?.[1];
  const description = html.match(
    /<meta name="description" content="([^"]+)"/,
  )?.[1];
  if (
    !title ||
    titles.has(title) ||
    !description ||
    descriptions.has(description) ||
    !html.includes(`rel="canonical" href="${url}"`) ||
    /<meta[^>]+noindex/i.test(html)
  )
    throw new Error('Check search metadata for ' + pathname);
  titles.add(title);
  descriptions.add(description);
  for (const match of html.matchAll(/<a\s[^>]*href="(\/[^"]*)"/g))
    links.add(origin + match[1]);
}
for (const path of [
  '/',
  '/join',
  '/demo',
  '/how-it-works',
  '/updates',
  '/privacy',
  '/contact',
]) {
  if (!urls.includes(origin + path))
    throw new Error('Missing sitemap entry for ' + path);
}
if (urls.some((url) => !links.has(url)))
  throw new Error('Missing internal page link');
console.log('Public build checks passed.');
