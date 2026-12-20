import { $, element } from '../../shared/dom.js';
import { blurbCharacterLimit } from '../write/composer.js';
import { demoMoment, usedSlots } from '../../data/clock.js';
import {
  exploreUntil,
  identity,
  isLive,
  newestFirst,
  saveBlurb,
} from '../../data/post-store.js';
import { refresh } from '../../shell/runtime.js';
import {
  closeLikes,
  createLikeButton,
  createViewCount,
  likesPost,
  recordPublicView,
  viewedPublicPosts,
} from '../reactions/reactions.js';
import { people } from '../../data/people.js';
import { canTag } from '../people/relationships.js';
import { friendsPosts, ownPosts, publicPosts } from '../../data/posts.js';
import { closePhoto, viewedPost } from '../photos/photos.js';
import { closeRead, openRead, readingPost } from '../replies/replies.js';
import { addBubbleOutline, clearBubbles } from '../blurbs/cards.js';

/* Blurbable © 2025–2026 Daniel Zhu. Subject to the repository LICENSE. */

// Friends' shared blurbs: search, pagination, and photo flips. Grid spacing and
// card presentation live in explore.css. app.js calls render on entry.
function createExplore() {
  const sheet = $('explore-check-in');
  const thought = $('check-in-thought');
  const trigger = $('explore-write');

  function showCheckIn(open) {
    sheet.hidden = !open;
    $('explore-invitation').hidden = open;
    trigger.setAttribute('aria-expanded', String(open));
  }

  function updateCheckIn() {
    const body = thought.value.trim().toLowerCase();
    const remaining =
      blurbCharacterLimit - Math.max(thought.value.length, body.length);
    const used = usedSlots.has(demoMoment().slot);
    $('check-in-count').textContent = String(remaining);
    $('check-in-share').disabled = used || !body || remaining < 0;
    $('check-in-status').textContent = used
      ? 'you already shared this quarter hour.'
      : '';
  }

  trigger.addEventListener('click', () => {
    showCheckIn(true);
    updateCheckIn();
    thought.focus({ preventScroll: true });
  });
  function dismissCheckIn() {
    showCheckIn(false);
    trigger.focus({ preventScroll: true });
  }
  $('check-in-cancel').addEventListener('click', dismissCheckIn);
  sheet.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      dismissCheckIn();
    }
  });
  thought.maxLength = blurbCharacterLimit;
  thought.addEventListener('input', updateCheckIn);
  // Keep the sheet above the keyboard until its submit action finishes.
  $('check-in-share').addEventListener('mousedown', (event) => {
    if (document.activeElement === thought) event.preventDefault();
  });
  sheet.addEventListener('submit', (event) => {
    event.preventDefault();
    updateCheckIn();
    if (
      sheet.hidden ||
      $('explore').hidden ||
      $('explore-gate').hidden ||
      $('check-in-share').disabled
    )
      return;
    saveBlurb(demoMoment(), thought.value.trim().toLowerCase(), 'friends');
    sheet.reset();
    showCheckIn(false);
    refresh();
    renderExplore();
    $('explore-title').focus({ preventScroll: true });
  });

  const pageSize = 12;
  let exploreLimit = pageSize;
  let exploreMatches = [];
  const exploreViewPosts = new WeakMap();
  const publicViewObserver = new IntersectionObserver(
    (entries) => {
      if ($('explore').hidden) return;
      entries.forEach((entry) => {
        if (entry.isIntersecting && entry.intersectionRatio >= 0.6) {
          recordPublicView(exploreViewPosts.get(entry.target));
          publicViewObserver.unobserve(entry.target);
        }
      });
    },
    { root: $('explore-scroll'), threshold: 0.6 },
  );
  // Use the same audience and expiry rules for previews and the open feed.
  function currentPosts() {
    const friends = new Set(
      people.filter(canTag).map((person) => person.username),
    );
    return [...friendsPosts, ...publicPosts, ...ownPosts]
      .filter(
        (post) =>
          post.audience !== 'private' &&
          (post.isOwn || friends.has(identity(post).username)) &&
          isLive(post),
      )
      .sort(newestFirst);
  }

  // Decorative excerpts have no post controls and never record a post view.
  function renderGlimpse(posts) {
    const columns = [element('div'), element('div')];
    posts.slice(0, 12).forEach((post, index) => {
      const card = element('div', 'glimpse-blurb');
      const words = post.body.trim().split(/\s+/);
      const excerpt =
        words.slice(0, 9).join(' ') + (words.length > 9 ? '…' : '');
      card.append(
        element('strong', '', identity(post).name),
        element('p', '', excerpt),
      );
      columns[index % 2].append(card);
    });
    $('explore-glimpse').replaceChildren(...columns);
  }
  function renderExplore() {
    const locked = demoMoment().date.getTime() >= exploreUntil;
    const scroll = $('explore-scroll');
    if (!sheet.hidden) updateCheckIn();
    const lostAccess = locked && !scroll.hidden && !$('explore').hidden;
    scroll.hidden = locked;
    $('explore-gate').hidden = !scroll.hidden;
    if (scroll.hidden) {
      if (lostAccess) {
        if (likesPost) closeLikes();
        if (viewedPost) closePhoto();
        if (readingPost) closeRead();
        $('explore-write').focus({ preventScroll: true });
      }
      publicViewObserver.disconnect();
      exploreMatches = [];
      clearBubbles($('explore-posts'));
      $('explore-results').textContent = '';
      $('explore-more').textContent = '';
      if (!$('explore').hidden) renderGlimpse(currentPosts());
      return;
    }
    $('explore-glimpse').replaceChildren();
    const query = $('explore-search')
      .value.trim()
      .toLowerCase()
      .replace(/^@/, '');
    exploreMatches = currentPosts().filter(
      (post) =>
        !query ||
        identity(post).name.includes(query) ||
        identity(post).username.includes(query),
    );
    const target = $('explore-posts');
    publicViewObserver.disconnect();
    clearBubbles(target);
    if (!exploreMatches.length)
      target.append(
        element(
          'p',
          'activity-empty',
          query
            ? 'no one by that name here yet.'
            : 'a little quiet here. check in later.',
        ),
      );
    else
      target.append(
        element('div', 'explore-column'),
        element('div', 'explore-column'),
      );
    appendExplore(0);
    $('explore-results').textContent =
      exploreMatches.length +
      ' shared ' +
      (exploreMatches.length === 1 ? 'blurb' : 'blurbs');
  }
  function appendExplore(start) {
    const target = $('explore-posts');
    exploreMatches.slice(start, exploreLimit).forEach((post, index) => {
      const tile = element('article', 'discover-tile'),
        flipper = element('div', 'discover-flipper'),
        card = element('div', 'blurb-card discover-front');
      const column = (start + index) % 2;
      tile.dataset.side = column ? 'right' : 'left';
      const open = element('button', 'discover-open');
      open.type = 'button';
      open.setAttribute('aria-label', 'read blurb by ' + post.name);
      open.setAttribute('aria-haspopup', 'dialog');
      const author = element('span', 'author-identity');
      author.append(
        element('strong', '', post.name),
        element('span', 'handle', '@' + identity(post).username),
      );
      open.append(author, element('span', 'prose', post.body));
      open.style.setProperty(
        '--preview-lines',
        String([4, 5, 4][(start + index) % 3]),
      );
      open.addEventListener('click', () => openRead(post, open));
      const reactions = element('div', 'discover-reactions');
      reactions.append(createViewCount(post));
      card.append(open, reactions);
      flipper.append(card);
      tile.append(flipper);
      target.children[column].append(tile);
      addBubbleOutline(card);
      exploreViewPosts.set(tile, post);
      if (!viewedPublicPosts.has(post)) publicViewObserver.observe(tile);
      if (post.photo) {
        tile.classList.add('has-photo');
        const photo = element('button', 'photo-button');
        photo.type = 'button';
        photo.title = 'flip to photo';
        photo.setAttribute(
          'aria-label',
          'flip blurb to see photo by ' + post.name,
        );
        photo.setAttribute('aria-expanded', 'false');
        photo.append($('add-photo').querySelector('svg').cloneNode(true));
        reactions.append(photo);
        const back = element('div', 'blurb-card discover-back');
        back.id = 'explore-photo-' + identity(post).username;
        back.inert = true;
        back.setAttribute('aria-hidden', 'true');
        photo.setAttribute('aria-controls', back.id);
        const returnButton = element('button', 'discover-photo-return');
        returnButton.type = 'button';
        returnButton.setAttribute(
          'aria-label',
          'flip back to blurb by ' + post.name,
        );
        const img = element('img');
        img.alt = post.photoAlt || 'photo from ' + post.name;
        img.decoding = 'async';
        const loading = element('span', 'loading-bar explore-photo-placeholder');
        loading.setAttribute('aria-hidden', 'true');
        img.addEventListener('load', () => {
          loading.hidden = true;
          returnButton.setAttribute('aria-busy', 'false');
        });
        img.addEventListener('error', () => {
          loading.hidden = true;
          img.hidden = true;
          returnButton.setAttribute('aria-busy', 'false');
          returnButton.append(element('span', 'photo-unavailable', 'photo unavailable'));
        });
        returnButton.append(img);
        const heart = createLikeButton(post, 'photo');
        heart.classList.add('discover-photo-like');
        back.append(returnButton, heart);
        flipper.append(back);
        addBubbleOutline(back);
        const flip = (show) => {
          if (show && !img.hasAttribute('src')) {
            returnButton.append(loading);
            returnButton.setAttribute('aria-busy', 'true');
            img.src = post.photo;
          }
          tile.classList.toggle('is-flipped', show);
          card.inert = show;
          back.inert = !show;
          card.setAttribute('aria-hidden', String(show));
          back.setAttribute('aria-hidden', String(!show));
          photo.setAttribute('aria-expanded', String(show));
          (show ? returnButton : photo).focus({ preventScroll: true });
        };
        photo.addEventListener('click', () => flip(true));
        returnButton.addEventListener('click', () => flip(false));
        tile.addEventListener('keydown', (event) => {
          if (event.key === 'Escape' && tile.classList.contains('is-flipped')) {
            event.preventDefault();
            flip(false);
          }
        });
      }
    });
    $('explore-more').textContent =
      exploreMatches.length && exploreLimit >= exploreMatches.length
        ? "that's everyone for now."
        : '';
  }
  const exploreObserver = new IntersectionObserver(
    (entries) => {
      if (
        $('explore').hidden ||
        !entries.some((entry) => entry.isIntersecting) ||
        exploreLimit >= exploreMatches.length
      )
        return;
      const start = exploreLimit;
      exploreLimit += pageSize;
      appendExplore(start);
    },
    { root: $('explore-scroll'), rootMargin: '300px' },
  );
  exploreObserver.observe($('explore-more'));
  $('explore-search').addEventListener('input', () => {
    exploreLimit = pageSize;
    renderExplore();
    $('explore-scroll').scrollTop = 0;
  });
  function updateExploreScroll() {
    const panel = $('explore-scroll'),
      top = Math.max(0, panel.scrollTop);
    panel.style.setProperty('--fade-top', Math.min(22, top) + 'px');
  }
  $('explore-scroll').addEventListener('scroll', updateExploreScroll, {
    passive: true,
  });

  return { renderExplore, closeCheckIn: () => showCheckIn(false) };
}

export { createExplore };
