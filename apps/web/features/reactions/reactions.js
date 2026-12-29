import { showLayer, hideLayer, stagger } from '../../shared/motion.js';
import { $, createIcon, element, onEscape } from '../../shared/dom.js';
import { profile } from '../../data/people.js';
import { identity, isLive } from '../../data/post-store.js';
import {
  finishJournalTransition,
  focusJournalCollection,
  journalTab,
  renderJournalCollections,
} from '../journal/journal.js';
import { personIdentity } from '../people/friends-list.js';
import { syncOverlays } from '../../shell/overlays.js';
import { motionQuery } from '../../shell/navigation.js';

// Reactions and liker lists
// Blurb hearts have counts. Photo hearts use independent state and never
// increment those counts.
const likePosts = new WeakMap();
const likeNumber = new Intl.NumberFormat('en', {
  notation: 'compact',
  maximumFractionDigits: 1,
});
const viewPosts = new WeakMap(),
  viewedPublicPosts = new WeakSet();
function updateViewCount(label, post) {
  const count = Math.max(0, Number(post.viewCount) || 0);
  label.querySelector('span').textContent = likeNumber
    .format(count)
    .toLowerCase();
  const heart = label.querySelector('.liked-indicator');
  if (heart) heart.hidden = !post.liked;
  label.setAttribute(
    'aria-label',
    count +
      (count === 1 ? ' view' : ' views') +
      (heart && post.liked ? ', liked' : ''),
  );
}
function createViewCount(post, { showLike = false } = {}) {
  const label = element('span', 'view-count');
  label.setAttribute('role', 'img');
  const count = element('span');
  count.setAttribute('aria-hidden', 'true');
  label.append(createIcon('eye'), count);
  if (showLike) {
    const heart = element('span', 'liked-indicator');
    heart.append(createIcon('heart'));
    label.append(heart);
  }
  viewPosts.set(label, post);
  updateViewCount(label, post);
  return label;
}
function recordPublicView(post) {
  if (post.audience === 'private' || viewedPublicPosts.has(post)) return;
  viewedPublicPosts.add(post);
  post.viewCount = (post.viewCount || 0) + 1;
  document.querySelectorAll('.view-count').forEach((label) => {
    if (viewPosts.get(label) === post) updateViewCount(label, post);
  });
}
const likeCounters = new WeakMap();
let likesPost = null,
  likesOpener = null,
  previewPost = null,
  previewOpener = null,
  likesHoverTimer;
const blurbLikers = (post) => [
  ...new Set([...(post.likers || []), ...(post.liked ? [profile] : [])]),
];
function hideLikesPreview() {
  clearTimeout(likesHoverTimer);
  $('likes-preview').hidden = true;
  previewPost = null;
  previewOpener = null;
}
function showLikesPreview(post, opener) {
  if (
    !opener.isConnected ||
    opener.closest('[inert]') ||
    !$('likes-viewer').hidden
  )
    return;
  previewPost = post;
  previewOpener = opener;
  const names = blurbLikers(post),
    preview = $('likes-preview');
  preview.replaceChildren(
    element(
      'strong',
      '',
      names.length
        ? names
            .slice(0, 3)
            .map((person) => (person === profile ? 'you' : person.name))
            .join(', ') +
            (names.length > 3 ? ' + ' + (names.length - 3) + ' more' : '')
        : 'no likes yet',
    ),
    element(
      'small',
      '',
      names.length ? 'view all · ' + names.length : 'view likes',
    ),
  );
  preview.hidden = false;
  const frame = document.querySelector('.phone').getBoundingClientRect(),
    anchor = opener.getBoundingClientRect();
  preview.style.left =
    Math.max(
      12,
      Math.min(
        anchor.left - frame.left,
        frame.width - preview.offsetWidth - 12,
      ),
    ) + 'px';
  preview.style.top =
    Math.max(12, anchor.top - frame.top - preview.offsetHeight - 6) + 'px';
}
function wireLikesPreview(button, post) {
  button.addEventListener('pointerenter', (event) => {
    if (event.pointerType !== 'mouse') return;
    clearTimeout(likesHoverTimer);
    likesHoverTimer = setTimeout(() => showLikesPreview(post, button), 240);
  });
  button.addEventListener('pointerleave', () => {
    clearTimeout(likesHoverTimer);
    likesHoverTimer = setTimeout(hideLikesPreview, 180);
  });
}
function openLikes(post, opener) {
  if (!post.isOwn && !isLive(post)) return;
  hideLikesPreview();
  finishJournalTransition();
  likesPost = post;
  likesOpener = opener;
  const list = $('post-likes-list'),
    names = blurbLikers(post);
  list.replaceChildren();
  $('post-likes-title').textContent =
    'liked by' + (names.length ? ' · ' + names.length : '');
  if (!names.length) {
    const empty = element('p', 'activity-empty', 'no likes yet.');
    empty.setAttribute('role', 'listitem');
    list.append(empty);
  }
  names.forEach((person) => {
    const row = element('div', 'people-row');
    row.setAttribute('role', 'listitem');
    row.append(personIdentity(person));
    if (person === profile) {
      row.querySelector('.relationship-label').remove();
      row.append(element('span', 'you-label', 'you'));
    }
    list.append(row);
  });
  showLayer($('likes-viewer'), likesOpener);
  stagger($('likes-viewer'), '.people-row');
  list.scrollTop = 0;
  syncOverlays();
  list.focus({ preventScroll: true });
}
function closeLikes() {
  hideLayer($('likes-viewer'), likesOpener);
  likesPost = null;
  syncOverlays();
  if (likesOpener?.isConnected && !likesOpener.closest('[hidden],[inert]'))
    likesOpener.focus({ preventScroll: true });
  else if (!$('journal').hidden)
    $('journal-' + journalTab + '-tab').focus({ preventScroll: true });
  else
    document
      .querySelector('.view:not([hidden]) h1')
      ?.focus({ preventScroll: true });
  likesOpener = null;
}
$('likes-preview').addEventListener('pointerenter', () =>
  clearTimeout(likesHoverTimer),
);
$('likes-preview').addEventListener('pointerleave', () => {
  likesHoverTimer = setTimeout(hideLikesPreview, 180);
});
$('likes-preview').addEventListener('focus', () =>
  clearTimeout(likesHoverTimer),
);
$('likes-preview').addEventListener('click', () => {
  if (previewPost) openLikes(previewPost, previewOpener);
});
$('close-likes').addEventListener('click', closeLikes);
$('likes-viewer').addEventListener('click', (event) => {
  if (event.target === $('likes-viewer')) closeLikes();
});
onEscape($('likes-viewer'), closeLikes);
$('likes-viewer').addEventListener('keydown', (event) => {
  if (event.key !== 'Tab') return;
  const first = $('close-likes');
  const last = $('post-likes-list');
  // Wrap at the boundaries and leave scrolling to the browser.
  if (event.target !== (event.shiftKey ? first : last)) return;
  event.preventDefault();
  (event.shiftKey ? last : first).focus({ preventScroll: true });
});
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') hideLikesPreview();
});
document.addEventListener('scroll', hideLikesPreview, true);
document.addEventListener('wheel', hideLikesPreview, { passive: true });
window.addEventListener('resize', hideLikesPreview);
function wireLikeHold(button, post) {
  let timer,
    origin = null,
    suppressClick = false;
  const cancel = () => {
    clearTimeout(timer);
    origin = null;
  };
  button.setAttribute(
    'aria-description',
    'hold to see who liked this blurb, or press shift f10',
  );
  button.addEventListener('pointerdown', (event) => {
    suppressClick = false;
    if (!event.isPrimary || event.button !== 0 || event.pointerType === 'mouse')
      return;
    cancel();
    origin = { x: event.clientX, y: event.clientY };
    timer = setTimeout(() => {
      if (!button.isConnected || button.closest('[hidden],[inert]')) return;
      suppressClick = true;
      origin = null;
      openLikes(post, button);
    }, 450);
  });
  button.addEventListener('pointermove', (event) => {
    if (
      origin &&
      Math.hypot(event.clientX - origin.x, event.clientY - origin.y) > 10
    ) {
      suppressClick = true;
      cancel();
    }
  });
  ['pointerup', 'pointercancel', 'pointerleave', 'lostpointercapture'].forEach(
    (type) => button.addEventListener(type, cancel),
  );
  button.addEventListener('contextmenu', (event) => {
    event.preventDefault();
    cancel();
    suppressClick = true;
    if ($('likes-viewer').hidden) openLikes(post, button);
  });
  button.addEventListener('keydown', (event) => {
    if (event.key === 'F10' && event.shiftKey) {
      event.preventDefault();
      openLikes(post, button);
    }
  });
  button.addEventListener(
    'click',
    (event) => {
      if (suppressClick) {
        suppressClick = false;
        event.preventDefault();
        event.stopImmediatePropagation();
      }
    },
    true,
  );
  wireLikesPreview(button, post);
}
function updateLikeButton(button, post) {
  const kind = button.dataset.likeKind || 'blurb',
    liked = kind === 'photo' ? post.photoLiked : post.liked;
  button.setAttribute('aria-pressed', String(!!liked));
  const count = blurbLikers(post).length,
    counter = likeCounters.get(button);
  if (counter) {
    counter.textContent = likeNumber.format(count).toLowerCase();
    counter.hidden = count === 0;
    counter.setAttribute(
      'aria-label',
      'view ' +
        count +
        ' ' +
        (count === 1 ? 'like' : 'likes') +
        ' on blurb by ' +
        identity(post).name,
    );
  }
  const action = liked ? 'unlike' : 'like';
  button.title = kind === 'photo' ? action + ' this photo' : '';
  button.setAttribute(
    'aria-label',
    action +
      ' ' +
      kind +
      ' by ' +
      identity(post).name +
      (kind === 'photo'
        ? ''
        : ', ' + count + ' ' + (count === 1 ? 'like' : 'likes')),
  );
}
const likeFeedback = new WeakMap();
// A double-tap always likes. Only an explicit heart press toggles the state.
function setLike(post, liked, kind = 'blurb') {
  hideLikesPreview();
  if (kind === 'photo') post.photoLiked = liked;
  else {
    post.liked = liked;
    document.querySelectorAll('.view-count').forEach((label) => {
      if (viewPosts.get(label) === post) updateViewCount(label, post);
    });
  }
  document.querySelectorAll('.like-button').forEach((button) => {
    if (likePosts.get(button) === post) updateLikeButton(button, post);
  });
}
function createLikeButton(post, kind = 'blurb') {
  const button = element('button', 'like-button');
  button.type = 'button';
  button.dataset.likeKind = kind;
  button.append(createIcon('heart'));
  if (kind === 'blurb') wireLikeHold(button, post);
  likePosts.set(button, post);
  updateLikeButton(button, post);
  button.addEventListener('click', () => {
    setLike(post, kind === 'photo' ? !post.photoLiked : !post.liked, kind);
    likeFeedback.get(button)?.cancel();
    if (
      !motionQuery.matches &&
      (kind === 'photo' ? post.photoLiked : post.liked)
    ) {
      const feedback = button
        .querySelector('svg')
        .animate(
          [
            { transform: 'scale(1)' },
            { transform: 'scale(1.12)' },
            { transform: 'scale(1)' },
          ],
          { duration: 190, easing: 'ease-out' },
        );
      likeFeedback.set(button, feedback);
    }
    if (
      !$('journal').hidden &&
      $('photo-viewer').hidden &&
      $('read-viewer').hidden
    ) {
      const restoreFocus =
        !!button.closest('#journal-liked-posts,#journal-tagged-posts') &&
        document.activeElement === button;
      renderJournalCollections();
      if (restoreFocus) focusJournalCollection(post, 'blurb');
    }
  });
  return button;
}

export {
  closeLikes,
  createLikeButton,
  createViewCount,
  hideLikesPreview,
  likeCounters,
  likesPost,
  openLikes,
  recordPublicView,
  setLike,
  updateLikeButton,
  viewedPublicPosts,
};
