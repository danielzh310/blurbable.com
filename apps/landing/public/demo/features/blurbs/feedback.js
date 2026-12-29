import { move } from '../../shared/motion.js';
import { $, createIcon, element } from '../../shared/dom.js';
import { motionQuery } from '../../shell/navigation.js';

const toast = $('blurb-feedback');
let feedbackTimer;
function clearFeedback() {
  if (!toast.hasChildNodes()) return;
  clearTimeout(feedbackTimer);
  toast.replaceChildren();
}
// Don't carry a confirmation into the next action or the reply keyboard.
document.addEventListener('pointerdown', clearFeedback, true);
document.addEventListener('keydown', clearFeedback, true);
function blurbFeedback(message, icon = 'check') {
  clearFeedback();
  toast.replaceChildren(createIcon(icon), message);
  feedbackTimer = setTimeout(clearFeedback, 1900);
}

// Keep only a placeholder where the blurb was. The post itself is already
// gone when the thread closes, even if the next card has the same author.
function removalMarker(opener) {
  const card = opener?.closest('.discover-tile, .blurb-card');
  if (!card?.isConnected || !card.offsetHeight) return null;
  const parent = card.parentElement;
  const index = Array.from(parent.children).indexOf(card);
  const column = card.closest('.explore-column');
  const side = column?.previousElementSibling ? 1 : 0;
  const height = card.offsetHeight;
  return (message) => {
    const container = column
      ? document.querySelectorAll('#explore-posts .explore-column')[side]
      : parent;
    if (!container?.offsetWidth || !container.querySelector('article')) {
      blurbFeedback(message, 'eye-off');
      return;
    }
    const marker = element('div', 'blurb-removed');
    marker.setAttribute('role', 'status');
    marker.style.height = height + 'px';
    marker.append(createIcon('eye-off'), message);
    container.insertBefore(marker, container.children[index] || null);
    setTimeout(async () => {
      if (!marker.isConnected) return;
      if (!motionQuery.matches) {
        await marker
          .animate(
            [
              { opacity: 1, height: height + 'px' },
              { opacity: 0, height: '0px' },
            ],
            { duration: 220, easing: 'ease-in-out' },
          )
          .finished.catch(() => {});
      }
      marker.remove();
    }, 1000);
  };
}

// Move the newly rendered tile from the writing position to its final spot.
// Saving and focus happen immediately, even if motion is disabled or interrupted.
function revealBlurb(origin, message) {
  const scroll = $('explore-scroll');
  scroll.scrollTop = 0;
  blurbFeedback(message);
  const tile = scroll.querySelector('.discover-tile');
  if (!tile || motionQuery.matches || !tile.offsetWidth) return;
  scroll.animate([{ opacity: 0.5 }, { opacity: 1 }], {
    duration: 240,
    easing: 'ease-out',
  });
  const end = tile.getBoundingClientRect();
  const scale = end.width / tile.offsetWidth;
  const x = (origin.left + origin.width / 2 - end.left - end.width / 2) / scale;
  const y = (origin.top + origin.height / 2 - end.top - end.height / 2) / scale;
  tile.animate(
    [
      { opacity: 0.35, transform: `translate(${x}px,${y}px) scale(1.12)` },
      {
        opacity: 0.9,
        transform: `translate(${x * 0.5 + Math.min(20, Math.abs(y) * 0.12)}px,${y * 0.5 - 10}px) scale(1.04)`,
      },
      { opacity: 1, transform: 'translate(0,0) scale(1)' },
    ],
    { duration: 390, easing: move },
  );
  tile
    .querySelector('.bubble-outline')
    .animate([{ fill: 'var(--avatar)' }, { fill: 'var(--paper)' }], {
      duration: 950,
      easing: 'ease-out',
    });
}

export { blurbFeedback, removalMarker, revealBlurb };
