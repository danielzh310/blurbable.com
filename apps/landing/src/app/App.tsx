/*
  Blurbable © 2025–2027

  This file is part of the Blurbable project.
  All rights reserved.

  Proprietary. Reuse requires written permission and credit to
  Blurbable, subject to the terms and exceptions
  in the repository's LICENSE. Credit alone is not permission.
*/

import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type MouseEvent,
} from 'react';
import { transitionContent } from './motion';
import { SiteAnalytics } from './SiteAnalytics';
import { Header } from './shell/Header';
import { pageForPath, pagePath, updateMetadata, type Tab } from './pages';
import { HowItWorks } from './features/home/HowItWorks';
import { HomePage } from './features/home/HomePage';
import { UpdatesPage } from './features/updates/UpdatesPage';
import { JoinDialog } from './features/signup/JoinDialog';
import {
  LegalPage,
  legalTabs,
  type LegalTab,
} from './features/legal/LegalPages';
import { SiteFooter } from './shell/SiteFooter';

// Accept old bookmarks without ever turning signed email fragments into paths.
function legacyPage() {
  const hash = location.hash.slice(1);
  return hash === 'home' ? 'home' : hash && pageForPath('/' + hash);
}

function currentPage(): Tab {
  return (
    legacyPage() || pageForPath(location.pathname.replace(/\/$/, '')) || 'home'
  );
}

const useBrowserLayout = import.meta.env.SSR ? useEffect : useLayoutEffect;

export default function App({ initialPage }: { initialPage?: Tab }) {
  const [tab, setTab] = useState<Tab>(() => initialPage ?? currentPage());
  const [visitedHome, setVisitedHome] = useState(tab === 'home');
  const [joinOpen, setJoinOpen] = useState(tab === 'join');
  const newPage = useRef(false);
  const mainRef = useRef<HTMLElement>(null);
  const previousTab = useRef(tab);
  // Normal links still work without the router, in a new tab or with a modifier.
  function followLink(event: MouseEvent<HTMLDivElement>) {
    if (
      event.defaultPrevented ||
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    )
      return;
    const link = (event.target as Element).closest('a');
    if (
      !link ||
      link.target ||
      link.hasAttribute('download') ||
      link.origin !== location.origin ||
      link.hash ||
      link.search
    )
      return;
    const next = pageForPath(link.pathname);
    if (!next) return;
    event.preventDefault();
    // Home's signup sheet preserves the embedded demo and its session.
    if (next === 'join' && (tab === 'home' || tab === 'join')) {
      // Some touch browsers do not focus the tapped link.
      link.focus({ preventScroll: true });
      setJoinOpen(true);
      return;
    }
    if (next !== tab) {
      newPage.current = true;
      history.pushState(null, '', pagePath(next));
    }
    const navigate = () => {
      setTab(next);
      setJoinOpen(next === 'join');
    };
    if (next === tab || joinOpen || next === 'join') navigate();
    else void transitionContent(navigate);
  }

  useEffect(() => {
    const update = () => {
      const next = currentPage();
      if (legacyPage()) {
        history.replaceState(null, '', pagePath(next) + location.search);
      }
      setTab(next);
      setJoinOpen(next === 'join');
    };
    update();
    window.addEventListener('popstate', update);
    window.addEventListener('hashchange', update);
    return () => {
      window.removeEventListener('popstate', update);
      window.removeEventListener('hashchange', update);
    };
  }, []);
  useEffect(() => {
    updateMetadata(tab);
  }, [tab]);

  useBrowserLayout(() => {
    if (tab === 'home') setVisitedHome(true);
    if (previousTab.current !== tab) {
      // Leave history traversal to the browser's scroll restoration.
      if (newPage.current) window.scrollTo({ top: 0, behavior: 'instant' });
      newPage.current = false;
      mainRef.current?.focus({ preventScroll: true });
      previousTab.current = tab;
    }
  }, [tab]);

  return (
    <div className="site-shell" onClick={followLink}>
      <SiteAnalytics page={tab} />
      <a
        className="skip-link"
        href="#main-content"
        onClick={(event) => {
          event.preventDefault();
          mainRef.current?.focus();
          mainRef.current?.scrollIntoView();
        }}
      >
        skip to main content
      </a>
      <div className="header-shell">
        <Header active={tab} />
      </div>

      <main
        ref={mainRef}
        id="main-content"
        tabIndex={-1}
        aria-label={tab}
        className="main-content page-layout"
      >
        {/* Keep the embedded session alive without loading it on deep links. */}
        {(visitedHome || tab === 'home') && (
          <div className="page-panel page-entering" hidden={tab !== 'home'}>
            <HomePage />
          </div>
        )}
        {tab !== 'home' && (
          <div key={tab} className="page-panel page-entering">
            {tab === 'how-it-works' && <HowItWorks />}
            {tab === 'join' && (
              <article className="text-page legal-page">
                <h1 className="page-title">join the blurbable beta</h1>
                <p>
                  the free beta is open to adults 18 and older in the u.s. we’ll
                  email you if a spot opens and occasionally share privacy
                  changes, new features and development updates. unsubscribe
                  anytime.
                </p>
                {!import.meta.env.SSR && (
                  <button
                    type="button"
                    className="primary-button"
                    aria-haspopup="dialog"
                    aria-controls="join-dialog"
                    onClick={() => setJoinOpen(true)}
                  >
                    join the waitlist
                  </button>
                )}
                <p>
                  curious first? <a href="/demo">try the demo</a> or{' '}
                  <a href="/how-it-works">see how it works</a>.
                </p>
              </article>
            )}

            {tab === 'updates' && <UpdatesPage />}

            {legalTabs.includes(tab as LegalTab) && (
              <LegalPage page={tab as LegalTab} />
            )}
          </div>
        )}
      </main>
      <SiteFooter />
      {!import.meta.env.SSR && (
        <JoinDialog open={joinOpen} onClose={() => setJoinOpen(false)} />
      )}
    </div>
  );
}
