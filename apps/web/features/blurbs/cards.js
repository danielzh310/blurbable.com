import { $, element } from '../../shared/dom.js';
import { identity } from '../../data/post-store.js';
import { dateLabel, demoDate } from '../../data/clock.js';
import {
  createLikeButton,
  createViewCount,
  hideLikesPreview,
  likeCounters,
  openLikes,
  updateLikeButton,
} from '../reactions/reactions.js';
import { openPhoto } from '../photos/photos.js';
import { createPinButton } from '../journal/pins.js';

const time = (h, minute = '00') =>
  (h % 12 || 12) + ':' + minute + ' ' + (h % 24 < 12 ? 'AM' : 'PM');

// Draw the body and curved tail as one outline, with no overlapping borders.
const bubbleObserver = new ResizeObserver((entries) => {
  entries.forEach(({ target }) => {
    const width = target.clientWidth,
      height = target.clientHeight;
    if (!width || !height) return;
    const svg = target.querySelector('.bubble-outline');
    if (target.matches('.discover-front,.discover-back')) {
      const right = width - 0.5,
        bottom = height - 0.5;
      const outline = `M 17 .5 H ${right - 10} Q ${right} .5 ${right} 10.5 V ${bottom - 10} Q ${right} ${bottom} ${right - 10} ${bottom} H .5 Q 7.5 ${bottom - 4} 7.5 ${bottom - 13} V 10.5 Q 7.5 .5 17 .5 Z`;
      svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
      svg.firstElementChild.setAttribute('d', outline);
      if (target.classList.contains('discover-back')) {
        const transform =
          target.closest('.discover-tile').dataset.side === 'right'
            ? `translate(${width} 0) scale(-1 1)`
            : '';
        const mask = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}"><path fill="white" transform="${transform}" d="${outline}"/></svg>`;
        target.style.setProperty(
          '--photo-mask',
          `url("data:image/svg+xml,${encodeURIComponent(mask)}")`,
        );
      }
      return;
    }
    const left = 14.5,
      right = width + 13.5,
      bottom = height - 0.5,
      r = Math.min(32, (height - 1) / 2, (width - 1) / 2);
    svg.setAttribute('viewBox', `0 0 ${width + 28} ${height}`);
    const outline = [
      `M ${left + r} .5 H ${right - r} Q ${right} .5 ${right} ${r}`,
      `V ${bottom - r} Q ${right} ${bottom} ${right - r} ${bottom}`,
      `H ${left + 24} C ${left + 9} ${bottom} ${left + 1} ${bottom + 1} ${left - 10} ${bottom}`,
      `C ${left - 13} ${bottom} ${left - 14} ${bottom - 1} ${left - 11} ${bottom - 4}`,
      `C ${left - 3} ${bottom - 12} ${left} ${bottom - 18} ${left} ${bottom - r}`,
      `V ${r} Q ${left} .5 ${left + r} .5 Z`,
    ].join(' ');
    svg.firstElementChild.setAttribute('d', outline);
    if (target.id === 'viewer-blurb') {
      // Mask the entire glass layer, including its backdrop blur, to the same bubble outline.
      const mask = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width + 28} ${height}"><path fill="white" d="${outline}"/></svg>`;
      target.style.setProperty(
        '--glass-mask',
        `url("data:image/svg+xml,${encodeURIComponent(mask)}")`,
      );
    }
  });
});
function addBubbleOutline(card) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('class', 'bubble-outline');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  svg.append(document.createElementNS('http://www.w3.org/2000/svg', 'path'));
  card.prepend(svg);
  bubbleObserver.observe(card);
}
function clearBubbles(container) {
  container
    .querySelectorAll('.blurb-card')
    .forEach((card) => bubbleObserver.unobserve(card));
  container.replaceChildren();
}
function authorLine(post) {
  const byline = element('div', 'byline');
  const person = identity(post),
    author = element('span', 'author-identity');
  author.append(
    element('strong', '', person.name),
    element('span', 'handle', '@' + person.username),
  );
  byline.append(author);
  if (post.isOwn) byline.append(element('span', 'own-label', 'you'));
  return byline;
}
function timestamp(post) {
  const minute = String(post.minute ?? 0).padStart(2, '0');
  const day = post.date || demoDate;
  const label = element(
    'time',
    'blurb-time',
    dateLabel.format(new Date(day + 'T12:00:00')) +
      ' · ' +
      time(post.hour, minute).toLowerCase(),
  );
  label.dateTime = `${day}T${String(post.hour).padStart(2, '0')}:${minute}`;
  if (post.edited) label.append(element('span', 'feed-edited', ' · edited'));
  return label;
}

function blurbFooter(post, pinnable = false) {
  const footer = element('div', 'blurb-footer'),
    button =
      post.audience === 'public'
        ? createViewCount(post)
        : createLikeButton(post);
  const reactions = element('div', 'blurb-reactions');
  reactions.append(button);
  if (post.audience === 'public') {
    // Public blurbs show views, but still allow liking and unliking by keyboard.
    reactions.append(createLikeButton(post));
  } else {
    const counter = element('button', 'likes-count-button');
    counter.type = 'button';
    counter.setAttribute('aria-haspopup', 'dialog');
    counter.setAttribute('aria-controls', 'likes-viewer');
    likeCounters.set(button, counter);
    updateLikeButton(button, post);
    counter.addEventListener('pointerenter', hideLikesPreview);
    counter.addEventListener('click', () => openLikes(post, counter));
    reactions.append(counter);
  }
  if (post.photo) {
    const photo = element('button', 'photo-button');
    photo.type = 'button';
    photo.setAttribute('aria-label', 'view photo from ' + identity(post).name);
    photo.setAttribute('aria-haspopup', 'dialog');
    photo.append($('add-photo').querySelector('svg').cloneNode(true));
    photo.addEventListener('click', () => openPhoto(post, photo));
    reactions.append(photo);
  }
  if (pinnable && post.isOwn && !post.archived && post.audience !== 'private')
    reactions.append(createPinButton(post));
  if (post.tags?.length && post.audience !== 'private')
    footer.append(
      element(
        'p',
        'blurb-tags',
        'with ' + post.tags.map((person) => '@' + person.username).join(' · '),
      ),
    );
  footer.append(reactions, timestamp(post));
  return footer;
}

export { addBubbleOutline, authorLine, blurbFooter, clearBubbles, time };
