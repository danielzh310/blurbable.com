import { activityLikes, friendRequests } from '../../data/people.js';
import { $, element } from '../../shared/dom.js';
import {
  createFollowButton,
  syncRelationships,
} from '../people/relationships.js';
import { motionQuery, setView } from '../../shell/navigation.js';
import { personIdentity } from '../people/friends-list.js';
import { openPhoto } from '../photos/photos.js';
import { renderJournal, selectJournalTab } from '../journal/journal.js';
import { isLive } from '../../data/post-store.js';
import { pinPosts } from '../journal/pins.js';

/* Blurbable © 2025–2026 Daniel Zhu. Subject to the repository LICENSE. */

// The header heart opens this panel. Unseen likes and pending requests share
// one badge. Button markup lives in index.html; visual rules in activity.css.
function createActivity() {
  let activityReturnView = 'friends';
  function updateActivityBadge() {
    const likes = activityLikes.filter((item) => !item.seen).length,
      requests = friendRequests.filter(
        (person) => person.status === 'pending',
      ).length,
      total = likes + requests;
    $('activity-count').textContent = total;
    $('activity-badge').hidden = total === 0;
    $('activity-toggle').setAttribute(
      'aria-label',
      'activity, ' +
        likes +
        ' new ' +
        (likes === 1 ? 'like' : 'likes') +
        ' and ' +
        requests +
        ' friend ' +
        (requests === 1 ? 'request' : 'requests'),
    );
  }
  const activityRows = new WeakMap();
  function markLikeSeen(button, item) {
    // Record the view now, but keep new likes emphasized until the next visit.
    item.seen = true;
    button.setAttribute(
      'aria-label',
      item.name + ' liked your ' + item.kind + ', seen. ' + item.post.body,
    );
    updateActivityBadge();
  }
  const activityObserver = new IntersectionObserver(
    (entries) => {
      entries.forEach(({ target, isIntersecting, intersectionRatio }) => {
        const item = activityRows.get(target);
        if (
          !item ||
          item.seen ||
          !isIntersecting ||
          intersectionRatio <= 0 ||
          $('activity').hidden
        )
          return;
        markLikeSeen(target, item);
        activityObserver.unobserve(target);
      });
    },
    { root: $('activity'), threshold: [0, 0.01] },
  );
  async function resolveRequest(person, action, card) {
    if (person.status !== 'pending') return;
    person.status = action === 'accept' ? 'accepted' : 'dismissed';
    const hadFocus = card.contains(document.activeElement);
    card
      .querySelectorAll('button')
      .forEach((button) => (button.disabled = true));
    if (action === 'accept') person.followsYou = true;
    $('activity-status').textContent =
      action === 'accept'
        ? person.name + ' now follows you.'
        : 'request set aside.';
    syncRelationships();
    updateActivityBadge();
    if (action === 'accept') {
      const actions = card.querySelector('.request-actions'),
        follow = createFollowButton(person);
      actions.replaceChildren(follow);
      card.classList.add('is-accepted');
      if (!motionQuery.matches)
        actions.animate(
          [
            { opacity: 0, transform: 'translateY(3px)' },
            { opacity: 1, transform: 'translateY(0)' },
          ],
          { duration: 220, easing: 'ease-out' },
        );
      if (hadFocus && !$('activity').hidden)
        follow.focus({ preventScroll: true });
      return;
    }
    if (hadFocus)
      (
        [...$('request-list').querySelectorAll('button:not(:disabled)')][0] ||
        $('activity-title')
      ).focus({ preventScroll: true });
    if (!motionQuery.matches) {
      const height = card.getBoundingClientRect().height;
      const animation = card.animate(
        [
          {
            height: height + 'px',
            paddingTop: '8px',
            paddingBottom: '8px',
            marginBottom: '8px',
            opacity: 1,
            transform: 'translateX(0)',
          },
          {
            height: height + 'px',
            paddingTop: '8px',
            paddingBottom: '8px',
            marginBottom: '8px',
            opacity: 0,
            transform: 'translateX(12px)',
            offset: 0.45,
          },
          {
            height: '0px',
            paddingTop: '0px',
            paddingBottom: '0px',
            marginBottom: '0px',
            opacity: 0,
            transform: 'translateX(12px)',
          },
        ],
        {
          duration: 340,
          easing: 'cubic-bezier(.22,1,.36,1)',
          fill: 'forwards',
        },
      );
      try {
        await animation.finished;
      } catch {}
    }
    // A reopened panel owns new rows; an old animation must not change them.
    if (!card.isConnected) return;
    card.remove();
    if (!$('request-list').children.length)
      $('request-list').append(
        element('p', 'activity-empty', 'no friend requests right now.'),
      );
  }
  function renderActivity() {
    activityObserver.disconnect();
    $('request-list').replaceChildren();
    const pending = friendRequests.filter(
      (person) => person.status === 'pending' || person.status === 'accepted',
    );
    if (!pending.length)
      $('request-list').append(
        element('p', 'activity-empty', 'no friend requests right now.'),
      );
    pending.forEach((person) => {
      const card = element(
          'div',
          'request-card' + (person.status === 'accepted' ? ' is-accepted' : ''),
        ),
        line = personIdentity(person);
      const actions = element('div', 'request-actions');
      if (person.status === 'accepted')
        actions.append(createFollowButton(person));
      else
        for (const action of ['accept', 'dismiss']) {
          const label = action === 'accept' ? 'accept' : 'delete';
          const button = element('button', 'request-' + action, label);
          button.type = 'button';
          button.setAttribute(
            'aria-label',
            label + ' friend request from ' + person.name,
          );
          button.addEventListener('click', () =>
            resolveRequest(person, action, card),
          );
          actions.append(button);
        }
      card.append(line, actions);
      $('request-list').append(card);
    });
    $('activity-likes').replaceChildren();
    if (!activityLikes.length)
      $('activity-likes').append(
        element('p', 'activity-empty', 'a little quiet here.'),
      );
    activityLikes.forEach((item) => {
      const button = element(
        'button',
        'activity-like' + (item.seen ? ' is-seen' : ''),
      );
      button.type = 'button';
      button.setAttribute(
        'aria-label',
        item.name +
          ' liked your ' +
          item.kind +
          ', ' +
          (item.seen ? 'seen' : 'new') +
          '. ' +
          item.post.body,
      );
      button.append(
        element('strong', '', item.name),
        document.createTextNode(' liked your ' + item.kind),
      );
      button.append(
        element(
          'p',
          '',
          item.post.body.length > 90
            ? item.post.body.slice(0, 87) + '…'
            : item.post.body,
        ),
      );
      button.addEventListener('click', () => {
        markLikeSeen(button, item);
        if (item.kind === 'photo') {
          openPhoto(item.post, button);
          return;
        }
        renderJournal();
        const destination =
          isLive(item.post) || item.post.pinned ? 'journal' : 'archive';
        if (destination === 'journal') selectJournalTab('feed');
        setView(destination, false);
        const pin = [...$(destination).querySelectorAll('.pin-button')].find(
            (other) => pinPosts.get(other) === item.post,
          ),
          card = pin?.closest('article');
        if (card) {
          card.tabIndex = -1;
          card.scrollIntoView({ block: 'center' });
          card.focus({ preventScroll: true });
        } else $(destination + '-title').focus({ preventScroll: true });
      });
      $('activity-likes').append(button);
      activityRows.set(button, item);
      if (!item.seen) activityObserver.observe(button);
    });
    updateActivityBadge();
  }
  function closeActivity() {
    setView(activityReturnView, false);
    $('activity-toggle').focus({ preventScroll: true });
  }
  $('activity-toggle').addEventListener('click', () => {
    const current = document.querySelector('.view:not([hidden])').id;
    if (current === 'activity') {
      closeActivity();
      return;
    }
    activityReturnView = current;
    $('activity-status').textContent = '';
    renderActivity();
    setView('activity');
    $('activity').scrollTop = 0;
  });
  $('activity').addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      closeActivity();
    }
  });
  return updateActivityBadge;
}

export { createActivity };
