/*
  Blurbable © 2025–2026

  This file is part of the Blurbable project.
  All rights reserved.

  Proprietary. Reuse requires written permission and credit to
  Blurbable, subject to the terms and exceptions
  in the repository's LICENSE. Credit alone is not permission.
*/

import { useEffect, useRef, useState } from 'react';
import { SiteAnalytics } from './SiteAnalytics';
import { Header, Tab } from './shell/Header';
import { HomePage } from './features/home/HomePage';
import { UpdatesPage } from './features/updates/UpdatesPage';
import { JoinDialog } from './features/signup/JoinDialog';
import { LegalPage, legalTabs, type LegalTab } from './features/legal/LegalPages';
import { SiteFooter } from './shell/SiteFooter';
import { LaunchChecklist } from './features/checklist/LaunchChecklist';

type Page = Exclude<Tab, 'join'>;
// Preserve the title served in index.html when returning from another tab.
const homeTitle = document.title;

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
    document.title =
      visibleTab === 'home' ? homeTitle : `${visibleTab} · blurbable`;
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
    <div className="site-shell">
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
          {visibleTab === 'home' && <HomePage onJoin={() => navigate('join')} />}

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
      <JoinDialog open={joinOpen} onClose={() => setJoinOpen(false)} />
    </div>
  );
}
