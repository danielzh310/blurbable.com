import type { LegalTab } from './features/legal/LegalPages';

// The browser and the static build use the same list of public destinations.
export const origin = 'https://www.blurbable.com';
export const pages = {
  home: {
    title: 'blurbable – group chats for friends',
    description:
      'share updates with friends and make plans in a side chat that closes after the event.',
  },
  updates: {
    title: 'updates – blurbable',
    description:
      'see what’s new in the demo and follow progress on the blurbable beta.',
  },
  'how-it-works': {
    title: 'how blurbable works',
    description:
      'learn how to share a 140-character blurb, invite friends to an event chat and choose when it closes.',
  },
  join: {
    title: 'join the free beta waitlist – blurbable',
    description:
      'join the free u.s. beta waitlist for ages 18 and up. confirm your email to get an invite if a spot opens.',
  },
  privacy: {
    title: 'privacy policy – blurbable',
    description:
      'find out what stays on your device, how blurbable handles waitlist emails and site analytics, and how to request deletion.',
  },
  contact: {
    title: 'contact blurbable – support and data requests',
    description:
      'ask a question, get help with the beta waitlist or send a privacy or data deletion request to blurbable.',
  },
  terms: {
    title: 'terms of service – blurbable',
    description:
      'read the terms for trying the blurbable demo, joining the beta waitlist and sharing your own content.',
  },
  cookies: {
    title: 'cookies and browser storage – blurbable',
    description:
      'see what the blurbable demo stores in your browser, how analytics works and how to clear your saved theme.',
  },
  refunds: {
    title: 'refund policy – blurbable',
    description:
      'the blurbable demo is free. learn about payments, subscriptions and our refund policy.',
  },
  accessibility: {
    title: 'accessibility – blurbable',
    description:
      'learn how to navigate blurbable with a keyboard, use reduced motion and report accessibility issues.',
  },
  credits: {
    title: 'licenses and credits – blurbable',
    description:
      'find credits and licenses for the icons, fonts, photography and software used in blurbable.',
  },
} satisfies Record<
  LegalTab | 'home' | 'updates' | 'how-it-works' | 'join',
  {
    title: string;
    description: string;
  }
>;

export type PublicPage = keyof typeof pages;
export type Tab = PublicPage;

export const pagePath = (page: Tab) => (page === 'home' ? '/' : '/' + page);

export function pageForPath(path: string): Tab | undefined {
  if (path === '/') return 'home';
  return (Object.keys(pages) as PublicPage[]).find(
    (page) => pagePath(page) === path,
  );
}

export function updateMetadata(page: Tab) {
  const { title, description } = pages[page];
  const url = origin + pagePath(page);
  document.title = title;
  document.querySelector('link[rel="canonical"]')?.setAttribute('href', url);
  document
    .querySelector('meta[name="description"]')
    ?.setAttribute('content', description);
  for (const [name, content] of Object.entries({ title, description, url })) {
    document
      .querySelector(`meta[property="og:${name}"]`)
      ?.setAttribute('content', content);
  }
}
