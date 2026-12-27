import type { LegalTab } from './features/legal/LegalPages';

// The browser and the static build use the same list of public destinations.
export const origin = 'https://www.blurbable.com';
export const pages = {
  home: {
    title: 'blurbable – group chats and quick updates for friends',
    description:
      'share short updates with friends and start temporary event chats right from your group chat. try the blurbable demo or join the free beta waitlist.',
  },
  updates: {
    title: 'blurbable updates – demo and beta news',
    description:
      'see what’s new at blurbable, from the first group chats to the interactive demo and free beta waitlist.',
  },
  'how-it-works': {
    title: 'how blurbable works – chats, events and blurbs',
    description:
      'learn how to start a temporary event chat, choose who joins and share short updates with friends in explore.',
  },
  join: {
    title: 'join the free beta waitlist – blurbable',
    description:
      'sign up for the free blurbable beta waitlist. if a spot opens for you, we’ll email an invite. for ages 18 and up.',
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
export type Tab = PublicPage | 'checklist';

export const pagePath = (page: Tab) => (page === 'home' ? '/' : '/' + page);

export function pageForPath(path: string): Tab | undefined {
  if (path === '/') return 'home';
  if (import.meta.env.DEV && path === '/checklist') return 'checklist';
  return (Object.keys(pages) as PublicPage[]).find(
    (page) => pagePath(page) === path,
  );
}

export function updateMetadata(page: Tab) {
  if (page === 'checklist') return;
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
