/* Generated from apps/web by npm run demo:sync. Edit the source, not this copy. */
document.documentElement.dataset.embedded = String(window.self !== window.top);
/* Blurbable © 2025–2026 Daniel Zhu. Subject to the repository LICENSE. */

/**
 * @fileoverview Applies the saved/system theme before the first paint.
 * Loaded synchronously in <head>; app.js then connects the settings button.
 * Only the theme preference persists. Demo posts and relationships are in memory.
 */

const themeMedia = window.matchMedia('(prefers-color-scheme: dark)');
// Native scrolling is the default; keep the original rolodex for comparison.
document.documentElement.dataset.feedScroll =
  new URLSearchParams(location.search).get('scroll') === 'rolodex'
    ? 'rolodex'
    : 'native';
let preferredTheme = null;
try {
  const saved = localStorage.getItem('blurbable-theme');
  if (saved === 'light' || saved === 'dark') preferredTheme = saved;
} catch {}
// CSS reads data-theme to select the color tokens in styles.css.
function applyTheme() {
  const theme = preferredTheme || (themeMedia.matches ? 'dark' : 'light');
  document.documentElement.dataset.theme = theme;
  const toggle = document.getElementById('theme-toggle');
  if (toggle) {
    const label =
      'switch to ' + (theme === 'dark' ? 'light' : 'dark') + ' mode';
    toggle.setAttribute('aria-label', label);
    toggle.title = label;
  }
  const themeState = document.getElementById('theme-state');
  if (themeState) themeState.textContent = theme + ' mode';
}
applyTheme();

// Show the shell only while app.js initializes; never add an artificial delay.
document.documentElement.dataset.demoState = 'loading';
const demoBootTimeout = window.setTimeout(() => {
  if (document.documentElement.dataset.demoState === 'loading')
    document.documentElement.dataset.demoState = 'error';
}, 15000);
window.addEventListener(
  'blurbable-demo-ready',
  () => {
    clearTimeout(demoBootTimeout);
    document.documentElement.dataset.demoState = 'ready';
  },
  { once: true },
);
themeMedia.addEventListener('change', () => {
  if (!preferredTheme) applyTheme();
});
