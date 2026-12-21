import { demoMoment } from '../../data/clock.js';
import { lastSentPost, postingWait } from '../../data/post-store.js';
import { element } from '../../shared/dom.js';

// Start full at the moment of posting, even midway through a quarter hour.
// Reopening a draft or editing the post must not restart the countdown.
function postingRing(container, onReady) {
  const ring = element('span', 'posting-ring');
  ring.setAttribute('role', 'timer');
  ring.setAttribute('aria-label', 'time until you can share again');
  const description = element('span', 'sr-only');
  ring.append(description);
  container.prepend(ring);
  let timer;

  function update() {
    clearTimeout(timer);
    const moment = demoMoment();
    const wait = postingWait(moment);
    ring.hidden = !wait;
    if (!wait || !ring.isConnected || ring.closest('[hidden]')) return;
    const seconds = Math.ceil(wait / 1000);
    const elapsed = Math.max(0, moment.date.getTime() - lastSentPost.createdAt);
    const duration = wait + elapsed;
    ring.style.setProperty('--remaining', wait / duration + 'turn');
    ring.style.setProperty('--hand', -seconds * 6 + 'deg');
    const minutes = Math.ceil(seconds / 60);
    const label = minutes === 1 ? 'a minute or less' : minutes + ' minutes';
    if (description.textContent !== label) description.textContent = label;
    // Keep changes smaller than a pixel even for a short window. Drawing
    // from the clock directly also catches up immediately after a tab sleeps.
    const interval = Math.min(1000, Math.max(40, duration / 120));
    timer = setTimeout(
      () => {
        if (!ring.isConnected || ring.closest('[hidden]')) return;
        if (postingWait()) update();
        else onReady();
      },
      Math.min(interval, wait % 1000 || 1000) + 5,
    );
  }
  return update;
}

export { postingRing };
