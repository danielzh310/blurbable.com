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
  ['image metadata', /XML:com\.adobe\.xmp|Exif\x00\x00/],
];

const files = await readdir('dist', { recursive: true, withFileTypes: true });
for (const file of files) {
  if (file.isDirectory()) {
    if (file.name.startsWith('.'))
      throw new Error('Hidden directory in public build');
    continue;
  }
  const path = join(file.parentPath, file.name);
  if (!file.isFile() || /^\.|\.map$|\.(?:pem|key|sql)$/i.test(file.name))
    throw new Error('Unexpected file in public build');
  const bytes = await readFile(path);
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
console.log('Public build checks passed.');
