import {
  advancePostingWindow,
  dayMs,
  demoMoment,
  quarterHourMs,
} from '../data/clock.js';
import { updateComposer } from '../features/write/composer.js';
import { canRead, exploreUntil, isLive, postedAt } from '../data/post-store.js';
import { friendsPosts, ownPosts, publicPosts } from '../data/posts.js';
import {
  closeLikes,
  hideLikesPreview,
  likesPost,
} from '../features/reactions/reactions.js';
import { closePhoto, viewedPost } from '../features/photos/photos.js';
import { closeRead, readingPost } from '../features/replies/replies.js';
import { renderJournal } from '../features/journal/journal.js';
import { chats, renderExplore } from './runtime.js';
import { $ } from '../shared/dom.js';
import { renderPersonPosts } from '../features/people/profiles.js';

let slotTimer;
let expiryTimer;
function scheduleNextSlot() {
  clearTimeout(slotTimer);
  const remaining =
    quarterHourMs - (demoMoment().date.getTime() % quarterHourMs);
  slotTimer = setTimeout(() => {
    updateComposer();
    expireFeed();
    scheduleNextSlot();
  }, remaining + 20);
}

function scheduleExpiry() {
  clearTimeout(expiryTimer);
  const now = demoMoment().date.getTime();
  const next = Math.min(
    exploreUntil > now ? exploreUntil : Infinity,
    ...[...friendsPosts, ...ownPosts, ...publicPosts]
      .filter((post) => isLive(post, now))
      .map((post) => postedAt(post) + dayMs),
  );
  if (Number.isFinite(next))
    expiryTimer = setTimeout(expireFeed, Math.max(20, next - now + 20));
}
function expireFeed() {
  hideLikesPreview();
  if (likesPost && !likesPost.isOwn && !isLive(likesPost)) closeLikes();
  if (viewedPost && !viewedPost.isOwn && !isLive(viewedPost)) closePhoto();
  if (readingPost && !canRead(readingPost)) closeRead();
  const now = demoMoment().date.getTime();
  for (let i = friendsPosts.length - 1; i >= 0; i--) {
    if (postedAt(friendsPosts[i]) + dayMs <= now) {
      if (friendsPosts[i].photo) URL.revokeObjectURL(friendsPosts[i].photo);
      friendsPosts.splice(i, 1);
    }
  }
  renderJournal();
  renderExplore();
  if (!$('person-viewer').hidden) renderPersonPosts();
  scheduleExpiry();
}

$('next-slot')?.addEventListener('click', () => {
  advancePostingWindow();
  chats.onClock();
  updateComposer();
  expireFeed();
  scheduleNextSlot();
});
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) {
    updateComposer();
    expireFeed();
    scheduleNextSlot();
  }
});

export { scheduleExpiry, scheduleNextSlot };
