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

export function deploymentMode() {
  const env = process.env;
  if (env.VERCEL !== '1' || !deploymentOrigin() || env.WAITLIST_TEST_MODE)
    return 'paused';
  const keys = [
    env.WAITLIST_LINK_SECRET,
    env.WAITLIST_SUPPRESSION_SECRET,
    env.WAITLIST_RATE_LIMIT_SECRET,
  ];
  if (
    keys.some((key) => !key || key.trim().length < 32) ||
    new Set(keys).size !== keys.length ||
    !env.POSTGRES_URL?.trim() ||
    !env.RESEND_API_KEY?.trim() ||
    !env.WAITLIST_FROM?.trim() ||
    /[\r\n]/.test(env.WAITLIST_FROM)
  )
    return 'paused';
  if (
    env.VERCEL_ENV === 'preview' &&
    env.WAITLIST_MODE === 'verify' &&
    env.WAITLIST_TEST_RECIPIENT?.trim()
  ) {
    return 'verify';
  }
  if (
    env.VERCEL_ENV === 'production' &&
    env.WAITLIST_MODE === 'open' &&
    !env.WAITLIST_TEST_RECIPIENT
  ) {
    return 'open';
  }
  return 'paused';
}
