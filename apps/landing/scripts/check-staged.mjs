import { execFileSync } from 'node:child_process';
import { privateDataIssue } from './private-data.mjs';

// Read exactly what Git will commit, including partially staged files and
// forced additions. Avoid reporting filenames, which may contain addresses.
function git(...args) {
  return execFileSync('git', args, {
    maxBuffer: 32 * 1024 * 1024,
    stdio: ['ignore', 'pipe', 'ignore'],
  });
}

try {
  const paths = git(
    'diff',
    '--cached',
    '--no-renames',
    '--name-only',
    '--diff-filter=AMT',
    '-z',
  )
    .toString()
    .split('\0')
    .filter(Boolean);
  for (const path of paths) {
    const bytes = git('cat-file', 'blob', ':' + path);
    const issue = privateDataIssue(path, bytes);
    if (issue) {
      console.error(
        'Commit blocked: ' +
          issue +
          '. Review staged changes privately. Use example.org for test addresses.',
      );
      process.exitCode = 1;
      break;
    }
  }
} catch {
  console.error('Commit blocked: could not inspect staged files safely.');
  process.exitCode = 1;
}
