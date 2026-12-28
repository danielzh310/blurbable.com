document.documentElement.dataset.embedded = String(window.self !== window.top);
/* Blurbable © 2025–2027. Subject to the repository LICENSE. */

/**
 * Apply the saved appearance or estimated daylight before the first paint.
 * The optional location stays in the settings module for this page only.
 */

function savedAppearance() {
  try {
    const saved = localStorage.getItem('blurbable-theme');
    if (saved === 'light' || saved === 'dark') return saved;
  } catch {
    // Use daylight mode if browser storage is unavailable.
  }
  return 'auto';
}
function applyTheme(mode, point) {
  const now = new Date();
  const theme =
    mode === 'auto'
      ? isDaylight(now, point ?? timeZonePoint(now))
        ? 'light'
        : 'dark'
      : mode;
  document.documentElement.dataset.theme = theme;
  return theme;
}
applyTheme(savedAppearance());

// Show the shell only while app.js initializes; never add an artificial delay.
document.documentElement.dataset.demoState = 'loading';
function showBootError() {
  if (document.documentElement.dataset.demoState === 'loading')
    document.documentElement.dataset.demoState = 'error';
}
// app.js initializes synchronously before DOMContentLoaded. If a dependency
// failed or threw during startup, offer retry as soon as the browser knows.
document.addEventListener('DOMContentLoaded', showBootError, { once: true });
const demoBootTimeout = window.setTimeout(showBootError, 15000);
window.addEventListener(
  'blurbable-demo-ready',
  () => {
    clearTimeout(demoBootTimeout);
    document.documentElement.dataset.demoState = 'ready';
  },
  { once: true },
);
