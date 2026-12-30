/*
  Blurbable © 2025–2027

  This file is part of the Blurbable project.
  All rights reserved.

  Proprietary. Reuse requires written permission and credit to
  Blurbable, subject to the terms and exceptions
  in the repository's LICENSE. Credit alone is not permission.
*/

import { useEffect, useRef, useState } from 'react';
import { Menu, X } from 'lucide-react';

import { policyLinks } from '../navigation';
import { pagePath, type Tab } from '../pages';
import { BrandMark } from './BrandMark';

export function Header({ active }: { active: Tab }) {
  const [open, setOpen] = useState(false);
  const menuRef = useRef<HTMLDialogElement | null>(null);
  const toggleRef = useRef<HTMLButtonElement | null>(null);
  const closeRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const menu = menuRef.current!;
    const toggle = toggleRef.current;
    const scrollY = window.scrollY;
    const previous = {
      position: document.body.style.position,
      top: document.body.style.top,
      width: document.body.style.width,
      overflow: document.body.style.overflow,
    };
    Object.assign(document.body.style, {
      position: 'fixed',
      top: `-${scrollY}px`,
      width: '100%',
      overflow: 'hidden',
    });
    menu.showModal();
    closeRef.current?.focus({ preventScroll: true });
    const desktop = window.matchMedia('(min-width: 768px)');
    const closeOnDesktop = () => {
      if (desktop.matches) setOpen(false);
    };
    const closeOnNavigation = () => setOpen(false);
    desktop.addEventListener('change', closeOnDesktop);
    window.addEventListener('hashchange', closeOnNavigation);
    window.addEventListener('popstate', closeOnNavigation);
    return () => {
      desktop.removeEventListener('change', closeOnDesktop);
      window.removeEventListener('hashchange', closeOnNavigation);
      window.removeEventListener('popstate', closeOnNavigation);
      menu.close();
      Object.assign(document.body.style, previous);
      window.scrollTo({ top: scrollY, behavior: 'instant' });
      if (toggle?.getClientRects().length)
        toggle.focus({ preventScroll: true });
    };
  }, [open]);

  const desktopTabs: Tab[] = ['home', 'updates'];

  return (
    <header className="site-header">
      <div className="header-inner">
        {/* Desktop */}
        <div className="header-desktop hidden md:flex items-center justify-between relative">
          <a href="/" className="brand-wordmark" aria-label="blurbable home">
            blurbable
          </a>

          <nav
            className="desktop-nav"
            data-active={active}
            aria-label="main navigation"
          >
            <span className="nav-indicator" aria-hidden="true" />
            {desktopTabs.map((t) => (
              <a
                key={t}
                href={pagePath(t)}
                className="nav-link"
                aria-current={active === t ? 'page' : undefined}
              >
                {t}
              </a>
            ))}
          </nav>

          <div className="w-[96px]" />
        </div>

        {/* Mobile */}
        <div className="header-mobile md:hidden relative flex items-center justify-between">
          <a href="/" className="mobile-brand" aria-label="blurbable home">
            <BrandMark />
          </a>
          <button
            ref={toggleRef}
            type="button"
            aria-label={open ? 'close menu' : 'open menu'}
            aria-expanded={open}
            aria-controls="mobile-navigation"
            aria-haspopup="dialog"
            className="menu-toggle"
            onClick={() => setOpen((v) => !v)}
          >
            <Menu className="menu-icon" strokeWidth={1.75} aria-hidden="true" />
          </button>

          <dialog
            ref={menuRef}
            id="mobile-navigation"
            className="mobile-menu"
            aria-label="site navigation"
            onCancel={(event) => {
              event.preventDefault();
              setOpen(false);
            }}
          >
            <div className="mobile-menu-header">
              <a
                href="/"
                className="mobile-brand"
                aria-label="blurbable home"
                onClick={() => setOpen(false)}
              >
                <BrandMark />
              </a>
              <button
                ref={closeRef}
                type="button"
                className="menu-toggle"
                aria-label="close menu"
                onClick={() => setOpen(false)}
              >
                <X
                  className="menu-icon"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
              </button>
            </div>
            <div className="mobile-menu-body">
              <nav className="mobile-menu-primary" aria-label="main navigation">
                {desktopTabs.map((t) => (
                  <a
                    key={t}
                    href={pagePath(t)}
                    className="mobile-nav-link"
                    onClick={() => setOpen(false)}
                    aria-current={active === t ? 'page' : undefined}
                  >
                    {t}
                  </a>
                ))}
              </nav>
              <section className="mobile-menu-legal">
                <h2 id="mobile-legal-title">privacy &amp; legal</h2>
                <nav aria-labelledby="mobile-legal-title">
                  {policyLinks.map(({ page, label }) => (
                    <a
                      key={page}
                      href={`/${page}`}
                      onClick={() => setOpen(false)}
                      aria-current={active === page ? 'page' : undefined}
                    >
                      {label}
                    </a>
                  ))}
                </nav>
              </section>
            </div>
          </dialog>
        </div>
      </div>
    </header>
  );
}
