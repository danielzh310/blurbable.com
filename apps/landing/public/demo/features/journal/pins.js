import { $, createIcon, element } from '../../shared/dom.js';
import { renderJournal } from './journal.js';
import { isLive } from '../../data/post-store.js';

// Pinned blurbs
// Pins keep your own public blurbs visible in the journal beyond the live
// window.
const pinPosts = new WeakMap();
function createPinButton(post) {
  const button = element('button', 'pin-button');
  button.type = 'button';
  pinPosts.set(button, post);
  button.setAttribute('aria-pressed', String(!!post.pinned));
  button.setAttribute(
    'aria-label',
    post.pinned ? 'unpin from profile' : 'pin to profile',
  );
  button.title = post.pinned
    ? 'unpin from profile'
    : post.audience === 'private'
      ? 'keep on your profile, visible only to you'
      : 'keep on your profile beyond 24 hours';
  button.append(createIcon('pin'));
  button.addEventListener('click', () => {
    const source = button.closest('.view').id;
    post.pinned = !post.pinned;
    renderJournal();
    $(
      source === 'archive' ? 'archive-pin-status' : 'profile-pin-status',
    ).textContent = post.pinned
      ? post.audience === 'private'
        ? 'pinned, still just for you.'
        : 'pinned to your profile.'
      : isLive(post)
        ? 'unpinned.'
        : 'unpinned. kept in your private archive.';
    const replacement = [...$(source).querySelectorAll('.pin-button')].find(
      (other) => pinPosts.get(other) === post,
    );
    (replacement || $(source + '-title')).focus({ preventScroll: true });
  });
  return button;
}

export { createPinButton, pinPosts };
