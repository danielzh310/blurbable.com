import { $ } from '../../shared/dom.js';

const choices = document.querySelectorAll('.appearance-modes button');
const locate = $('daylight-location');
let mode = savedAppearance();
let point = null;
let request = 0;
let pending = false;
let unavailable = false;
let timer;

function refreshDaylight() {
  clearTimeout(timer);
  const theme = applyTheme(mode, point);
  $('theme-state').textContent = theme + ' mode';
  if (mode === 'auto' && !document.hidden)
    timer = setTimeout(refreshDaylight, 60000 - (Date.now() % 60000));
}

function renderAppearance() {
  refreshDaylight();
  for (const choice of choices)
    choice.setAttribute('aria-pressed', String(mode === choice.dataset.mode));
  $('daylight-settings').hidden = mode !== 'auto';
  locate.querySelector('span').textContent = point
    ? 'use time zone instead'
    : pending
      ? 'cancel'
      : 'use my location';
  $('daylight-info').textContent = point
    ? 'sunrise and sunset use your approximate location until you reload.'
    : pending
      ? 'checking your location for this visit…'
      : unavailable
        ? 'location unavailable. using your time zone for sunrise and sunset.'
        : 'sunrise and sunset are estimated from your time zone. use your location for a closer estimate this visit.';
}

// Ignore late permission responses after a cancellation or mode change.
function resetLocation() {
  request++;
  pending = false;
  unavailable = false;
  point = null;
}
function choose(next) {
  if (mode === next) return;
  resetLocation();
  mode = next;
  try {
    if (mode === 'auto') localStorage.removeItem('blurbable-theme');
    else localStorage.setItem('blurbable-theme', mode);
  } catch {
    // Keep the choice for this session when storage is blocked.
  }
  renderAppearance();
}
for (const choice of choices)
  choice.addEventListener('click', () => choose(choice.dataset.mode));

locate.addEventListener('click', () => {
  if (mode !== 'auto') return;
  if (pending || point) {
    resetLocation();
    renderAppearance();
    return;
  }
  const id = ++request;
  pending = true;
  renderAppearance();
  function finish(position) {
    if (id !== request) return;
    pending = false;
    unavailable = !position;
    if (position) {
      const { latitude, longitude } = position.coords;
      point = [latitude, longitude].map((value) => Math.round(value * 10) / 10);
    }
    renderAppearance();
  }
  try {
    navigator.geolocation.getCurrentPosition(finish, () => finish(null), {
      enableHighAccuracy: false,
      maximumAge: 300000,
      timeout: 10000,
    });
  } catch {
    finish(null);
  }
});

document.addEventListener('visibilitychange', refreshDaylight);
window.addEventListener('pageshow', refreshDaylight);
window.addEventListener('storage', (event) => {
  if (event.key !== 'blurbable-theme' && event.key !== null) return;
  resetLocation();
  mode = savedAppearance();
  renderAppearance();
});
renderAppearance();
$('reset-local-demo').addEventListener('click', () => {
  try {
    localStorage.removeItem('blurbable-theme');
  } catch {
    // The page can still reset in-memory data without storage access.
  }
  window.location.reload();
});
