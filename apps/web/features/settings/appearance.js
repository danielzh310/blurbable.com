import { $ } from '../../shared/dom.js';

applyTheme();
$('reset-local-demo').addEventListener('click', () => {
  try {
    localStorage.removeItem('blurbable-theme');
  } catch {}
  window.location.reload();
});
$('theme-toggle').addEventListener('click', toggleTheme);
