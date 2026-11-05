/*
  Blurbable © 2025–2026 Daniel Zhu

  This file is part of the Blurbable project.
  All rights reserved.

  Proprietary. Reuse requires written permission and credit to
  Blurbable and Daniel Zhu, subject to the terms and exceptions
  in the repository's LICENSE. Credit alone is not permission.
*/

import { useEffect, useRef, useState } from 'react';
import { Header, Tab } from './components/Header';
import { AppDemo } from './components/AppDemo';
import { JoinDialog } from './components/JoinDialog';
import { LegalPage, legalTabs, type LegalTab } from './components/LegalPages';
import { SiteFooter } from './components/SiteFooter';
import { LaunchChecklist } from './components/LaunchChecklist';

type Page = Exclude<Tab, 'join'>;
function currentPage(): Page {
  const page = window.location.hash.slice(1);
  return [
    'home',
    'updates',
    ...legalTabs,
    ...(import.meta.env.DEV ? ['checklist'] : []),
  ].includes(page)
    ? (page as Page)
    : 'home';
}

export default function App() {
  const [tab, setTab] = useState<Page>(currentPage);
  const [visibleTab, setVisibleTab] = useState<Page>(currentPage);
  const [joinOpen, setJoinOpen] = useState(
    () => window.location.hash === '#join',
  );
  const [leaving, setLeaving] = useState(false);
  const mainRef = useRef<HTMLElement>(null);
  const previousTab = useRef(visibleTab);
  const navigate = (page: Tab) => {
    if (page === 'join') {
      setJoinOpen(true);
      return;
    }
    window.location.hash = page;
  };
  useEffect(() => {
    const update = () => {
      // Older #join links open the overlay over the current page.
      if (window.location.hash === '#join') {
        setJoinOpen(true);
        window.history.replaceState(
          null,
          '',
          `${window.location.pathname}${window.location.search}${tab === 'home' ? '' : '#' + tab}`,
        );
      } else {
        setJoinOpen(false);
        setTab(currentPage());
      }
    };
    if (window.location.hash === '#join') update();
    window.addEventListener('hashchange', update);
    return () => window.removeEventListener('hashchange', update);
  }, [tab]);
  useEffect(() => {
    document.title = `${visibleTab === 'home' ? '' : visibleTab + ' · '}blurbable`;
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

  // Newest-first list (reverse chronological: most recent at top)
  const updates = [
    {
      date: 'july 2026',
      title: 'building in public',
      body: "we're currently in development, creating a space that prioritizes authentic human connection over metrics and engagement.",
    },
    {
      date: 'coming soon',
      title: 'early access launch',
      body: 'beta signup is on hold while we get things ready. try the demo in the meantime.',
    },
  ];

  return (
    <div className="site-shell">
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
        <Header active={tab} onChange={navigate} />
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
          {visibleTab === 'home' && (
            <div className="home-layout">
              <div className="w-full">
                <div className="hero-grid">
                  {/* Hero */}
                  <div className="w-full min-w-0">
                    <div className="hero-copy">
                      <h1 className="hero-title reveal-first">
                        <span>your thoughts,</span>
                        <span>unfiltered</span>
                      </h1>

                      <p className="hero-description reveal-second">
                        share everyday moments with your people.
                      </p>
                      <button
                        type="button"
                        onClick={() => navigate('join')}
                        className="primary-button hero-cta reveal-third"
                        aria-haspopup="dialog"
                        aria-controls="join-dialog"
                      >
                        join the beta
                      </button>
                    </div>
                  </div>

                  {/* Interactive app preview */}
                  <div className="preview-stage w-full min-w-0 reveal-third">
                    <div className="w-full">
                      <AppDemo onJoin={() => navigate('join')} />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {visibleTab === 'updates' && (
            <section className="text-page updates-page">
              <h1 className="page-title">updates</h1>

              {updates.map((u) => (
                <article key={u.title} className="update-entry">
                  <p className="text-sm text-gray-500">{u.date}</p>
                  <h2 className="update-title">{u.title}</h2>
                  <p className="mt-2 text-gray-600 leading-relaxed">{u.body}</p>
                </article>
              ))}
            </section>
          )}

          {legalTabs.includes(visibleTab as LegalTab) && (
            <LegalPage page={visibleTab as LegalTab} />
          )}
          {import.meta.env.DEV && visibleTab === 'checklist' && (
            <LaunchChecklist />
          )}
        </div>
      </main>
      <SiteFooter />
      <JoinDialog open={joinOpen} onClose={() => setJoinOpen(false)} />
    </div>
  );
}
