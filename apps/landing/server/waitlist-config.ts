// Vite exposes only the resulting mode. The function checks these settings
// independently on every request, including the actual deployment origin.
export const publicOrigin = 'https://www.blurbable.com';

function previewOrigin(host: string | undefined) {
  if (!host || !/^[a-z0-9-]+\.vercel\.app$/i.test(host)) return null;
  return 'https://' + host.toLowerCase();
}

export function deploymentOrigin() {
  if (process.env.VERCEL_ENV === 'production') return publicOrigin;
  if (process.env.VERCEL_ENV === 'preview')
    return previewOrigin(process.env.VERCEL_URL);
  return null;
}

// Vercel's Visit button can open the branch alias instead of the build URL.
// Accept only the two exact Vercel-provided hosts for preview requests.
export function acceptsOrigin(origin: string) {
  const canonical = deploymentOrigin();
  if (!canonical) return false;
  return (
    origin === canonical ||
    (process.env.VERCEL_ENV === 'preview' &&
      origin === previewOrigin(process.env.VERCEL_BRANCH_URL))
  );
}

// Only static labels may appear in build logs. Never include environment values.
export function deploymentChecks() {
  const env = process.env;
  const issues: string[] = [];
  if (env.VERCEL !== '1' || !deploymentOrigin())
    issues.push(
      'check Vercel system variables (VERCEL, VERCEL_ENV, VERCEL_URL)',
    );
  if (env.WAITLIST_TEST_MODE) issues.push('remove WAITLIST_TEST_MODE');
  const secrets = new Set<string>();
  for (const name of [
    'WAITLIST_LINK_SECRET',
    'WAITLIST_SUPPRESSION_SECRET',
    'WAITLIST_RATE_LIMIT_SECRET',
  ]) {
    const value = env[name];
    if (!value) issues.push('missing ' + name);
    else if (value.trim().length < 32)
      issues.push(name + ' needs 32+ characters');
    else if (secrets.has(value))
      issues.push(name + ' duplicates another secret');
    else secrets.add(value);
  }
  for (const name of ['POSTGRES_URL', 'RESEND_API_KEY', 'WAITLIST_FROM']) {
    if (!env[name]?.trim()) issues.push('missing ' + name);
  }
  if (env.WAITLIST_FROM && /[\r\n]/.test(env.WAITLIST_FROM))
    issues.push('remove line breaks from WAITLIST_FROM');

  if (env.VERCEL_ENV === 'production') {
    if (env.WAITLIST_MODE !== 'open') issues.push('WAITLIST_MODE must be open');
    if (env.WAITLIST_TEST_RECIPIENT)
      issues.push('remove WAITLIST_TEST_RECIPIENT');
  } else if (env.VERCEL_ENV === 'preview') {
    if (env.WAITLIST_MODE !== 'verify')
      issues.push('WAITLIST_MODE must be verify');
    if (!env.WAITLIST_TEST_RECIPIENT?.trim())
      issues.push('missing WAITLIST_TEST_RECIPIENT');
  }
  return issues;
}

export function deploymentMode() {
  if (deploymentChecks().length) return 'paused';
  return process.env.VERCEL_ENV === 'production' ? 'open' : 'verify';
}
