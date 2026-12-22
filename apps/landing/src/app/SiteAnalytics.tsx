import { Analytics, type BeforeSendEvent } from '@vercel/analytics/react';
import type { Tab } from './shell/Header';

const productionOrigin = 'https://www.blurbable.com';

// Keep only page views. Drop query strings and fragments even if the browser
// loaded the page from a campaign link or a legacy signup URL.
function pageViewsOnly(event: BeforeSendEvent) {
  if (event.type !== 'pageview') return null;
  const url = new URL(event.url, productionOrigin);
  if (url.origin !== productionOrigin) return null;
  return { ...event, url: productionOrigin + url.pathname };
}

// The router uses hashes. Report the displayed tab as a stable path instead
// of recording every hash change or opening of the waitlist overlay.
export function SiteAnalytics({ page }: { page: Exclude<Tab, 'join'> }) {
  if (
    !import.meta.env.PROD ||
    window.location.origin !== productionOrigin ||
    page === 'checklist'
  ) {
    return null;
  }

  const path = page === 'home' ? '/' : '/' + page;
  return <Analytics route={path} path={path} beforeSend={pageViewsOnly} />;
}
