/*
  Blurbable © 2025–2026

  This file is part of the Blurbable project.
  All rights reserved.

  Proprietary. Reuse requires written permission and credit to
  Blurbable, subject to the terms and exceptions
  in the repository's LICENSE. Credit alone is not permission.
*/

import { useEffect, useRef, useState, type MouseEvent } from 'react';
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
import { LaunchChecklist } from './features/checklist/LaunchChecklist';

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

export default function App({ initialPage }: { initialPage?: Tab }) {
  const [tab, setTab] = useState<Tab>(() => initialPage ?? currentPage());
  const [visibleTab, setVisibleTab] = useState<Tab>(tab);
  const [joinOpen, setJoinOpen] = useState(tab === 'join');
  const [leaving, setLeaving] = useState(false);
  const mainRef = useRef<HTMLElement>(null);
  const previousTab = useRef(visibleTab);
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
      setJoinOpen(true);
      return;
    }
    if (next !== tab) history.pushState(null, '', pagePath(next));
    setTab(next);
    setJoinOpen(next === 'join');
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
    updateMetadata(visibleTab);
  }, [visibleTab]);

  useEffect(() => {
    if (tab === visibleTab) {
      setLeaving(false);
      return;
    }
    const reducedMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)',
    ).matches;
    setLeaving(!reducedMotion);
    const timer = window.setTimeout(
      () => {
        setVisibleTab(tab);
        setLeaving(false);
        window.scrollTo({ top: 0, behavior: 'instant' });
      },
      reducedMotion ? 0 : 140,
    );
    return () => window.clearTimeout(timer);
  }, [tab, visibleTab]);

  useEffect(() => {
    if (previousTab.current !== visibleTab) {
      mainRef.current?.focus({ preventScroll: true });
      previousTab.current = visibleTab;
    }
  }, [visibleTab]);

  return (
    <div className="site-shell" onClick={followLink}>
      <SiteAnalytics page={visibleTab} />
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
        aria-label={visibleTab}
        aria-busy={leaving}
        className="main-content page-layout"
      >
        <div
          key={visibleTab}
          className={`page-panel ${leaving ? 'page-leaving' : 'page-entering'}`}
        >
          {visibleTab === 'home' && <HomePage />}
          {visibleTab === 'how-it-works' && <HowItWorks />}
          {visibleTab === 'join' && (
            <article className="text-page legal-page">
              <h1 className="page-title">join the blurbable beta</h1>
              <p>
                the beta is free for adults 18 and older. if a spot opens for
                you, we’ll send an invite to your email. you can unsubscribe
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

          {visibleTab === 'updates' && <UpdatesPage />}

          {legalTabs.includes(visibleTab as LegalTab) && (
            <LegalPage page={visibleTab as LegalTab} />
          )}
          {import.meta.env.DEV && visibleTab === 'checklist' && (
            <LaunchChecklist />
          )}
        </div>
      </main>
      <SiteFooter />
      {!import.meta.env.SSR && (
        <JoinDialog open={joinOpen} onClose={() => setJoinOpen(false)} />
      )}
    </div>
  );
}
