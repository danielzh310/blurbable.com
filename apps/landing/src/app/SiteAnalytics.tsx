import { Analytics, type BeforeSendEvent } from '@vercel/analytics/react';
import { origin as productionOrigin, pagePath, type Tab } from './pages';

// Keep only page views. Drop query strings and fragments even if the browser
// loaded the page from a campaign link or a legacy signup URL.
function pageViewsOnly(event: BeforeSendEvent) {
  if (event.type !== 'pageview') return null;
  const url = new URL(event.url, productionOrigin);
  if (url.origin !== productionOrigin) return null;
  return { ...event, url: productionOrigin + url.pathname };
}

// Opening a waitlist dialog over the current page is not another page view.
export function SiteAnalytics({ page }: { page: Tab }) {
  if (
    import.meta.env.SSR ||
    !import.meta.env.PROD ||
    window.location.origin !== productionOrigin ||
    page === 'checklist'
  ) {
    return null;
  }

  const path = pagePath(page);
  return <Analytics route={path} path={path} beforeSend={pageViewsOnly} />;
}
