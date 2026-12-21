import { friendsPosts, ownPosts, publicPosts } from '../../data/posts.js';
import { isLive, newestFirst } from '../../data/post-store.js';
import { $, element } from '../../shared/dom.js';
import {
  addBubbleOutline,
  authorLine,
  blurbFooter,
  clearBubbles,
  time,
} from '../blurbs/cards.js';
import { profile } from '../../data/people.js';
import { hideLikesPreview } from '../reactions/reactions.js';
import { motionQuery, setView } from '../../shell/navigation.js';
import { syncRelationships } from '../people/relationships.js';
import { dateLabel, demoDate } from '../../data/clock.js';
import { openRead } from '../replies/replies.js';

// Journal collections and tab transitions
// Renders feed, liked, tagged, and private collections with the shared post
// renderer.
let journalTab = 'feed';
let journalAnimations = [],
  journalOutgoing = null;
function finishJournalTransition() {
  journalAnimations.forEach((animation) => animation.cancel());
  journalAnimations = [];
  if (journalOutgoing) {
    journalOutgoing.hidden = true;
    journalOutgoing.inert = false;
    journalOutgoing.removeAttribute('aria-hidden');
    journalOutgoing.style.removeProperty('position');
    journalOutgoing.style.removeProperty('inset');
    journalOutgoing = null;
  }
}
const journalCollectionPosts = new WeakMap();
function findJournalCard(panel, post) {
  return [...panel.querySelectorAll('article')].find(
    (article) => journalCollectionPosts.get(article) === post,
  );
}
function journalBody(post) {
  const open = element('button', 'journal-open prose', post.body);
  open.type = 'button';
  open.setAttribute('aria-haspopup', 'dialog');
  open.addEventListener('click', () => openRead(post, open));
  return open;
}
function renderJournalCollections() {
  const available = [...ownPosts, ...friendsPosts, ...publicPosts].filter(
    (post) =>
      post.audience !== 'private' &&
      !post.archived &&
      (post.isOwn || isLive(post)),
  );
  for (const kind of ['liked', 'tagged']) {
    const target = $('journal-' + kind + '-posts');
    clearBubbles(target);
    const posts = available
      .filter((post) =>
        kind === 'liked'
          ? post.liked || post.photoLiked
          : post.tags?.includes(profile),
      )
      .sort(newestFirst);
    if (!posts.length) {
      target.append(
        element(
          'p',
          'profile-empty',
          kind === 'liked'
            ? 'the blurbs and photos you like will show up here.'
            : 'when someone tags you, their blurb will show up here.',
        ),
      );
      continue;
    }
    posts.forEach((post) => {
      const card = element(
          'article',
          'blurb-card' + (post.isOwn ? ' is-own' : ''),
        ),
        byline = authorLine(post);
      const context =
        kind === 'tagged'
          ? 'tagged you'
          : post.photoLiked
            ? post.liked
              ? 'blurb + photo liked'
              : 'photo liked'
            : '';
      if (context) byline.append(element('span', 'journal-context', context));
      card.append(byline, journalBody(post), blurbFooter(post));
      journalCollectionPosts.set(card, post);
      target.append(card);
      addBubbleOutline(card);
    });
  }
  updateJournalFade();
}
function focusJournalCollection(post, kind) {
  const panel = $(
    journalTab === 'feed'
      ? 'journal-posts'
      : 'journal-' + journalTab + '-posts',
  );
  const card = findJournalCard(panel, post);
  (
    card?.querySelector(kind === 'photo' ? '.photo-button' : '.like-button') ||
    $('journal-' + journalTab + '-tab')
  ).focus({ preventScroll: true });
}
function selectJournalTab(name) {
  if (name === journalTab) return;
  hideLikesPreview();
  finishJournalTransition();
  const buttons = [...document.querySelectorAll('[data-journal-tab]')];
  const previous = buttons.findIndex(
      (button) => button.dataset.journalTab === journalTab,
    ),
    next = buttons.findIndex((button) => button.dataset.journalTab === name);
  if (next < 0) return;
  const outgoing = $(buttons[previous].getAttribute('aria-controls')),
    incoming = $(buttons[next].getAttribute('aria-controls'));
  const container = document.querySelector('.journal-panels'),
    oldHeight = container.getBoundingClientRect().height;
  const animate = !motionQuery.matches && !$('journal').hidden,
    direction = next > previous ? 1 : -1;
  journalTab = name;
  document
    .querySelector('.journal-tabs')
    .style.setProperty('--journal-tab-index', next);
  buttons.forEach((button) => {
    const selected = button.dataset.journalTab === name;
    button.setAttribute('aria-selected', String(selected));
    button.tabIndex = selected ? 0 : -1;
    $(button.getAttribute('aria-controls')).hidden = !selected;
  });
  renderJournalCollections();
  if (!animate) return;
  const newHeight = container.getBoundingClientRect().height;
  journalOutgoing = outgoing;
  outgoing.hidden = false;
  outgoing.inert = true;
  outgoing.setAttribute('aria-hidden', 'true');
  outgoing.style.position = 'absolute';
  outgoing.style.inset = '0 0 auto';
  const timing = {
    duration: 240,
    easing: 'cubic-bezier(.22,1,.36,1)',
    fill: 'both',
  };
  journalAnimations = [
    outgoing.animate(
      [
        { opacity: 1, transform: 'translateX(0)' },
        { opacity: 0, transform: `translateX(${-direction * 8}px)` },
      ],
      { ...timing, duration: 192, easing: 'cubic-bezier(.4,0,1,1)' },
    ),
    incoming.animate(
      [
        { opacity: 0, transform: `translateX(${direction * 8}px)` },
        { opacity: 1, transform: 'translateX(0)' },
      ],
      timing,
    ),
    container.animate(
      [{ height: oldHeight + 'px' }, { height: newHeight + 'px' }],
      timing,
    ),
  ];
  journalAnimations[1].finished.then(
    () => {
      finishJournalTransition();
      updateJournalFade();
    },
    () => {},
  );
}
document.querySelectorAll('[data-journal-tab]').forEach((button) => {
  button.addEventListener('click', () =>
    selectJournalTab(button.dataset.journalTab),
  );
  button.addEventListener('keydown', (event) => {
    const tabs = [...document.querySelectorAll('[data-journal-tab]')],
      index = tabs.indexOf(button);
    const next =
      event.key === 'ArrowRight'
        ? (index + 1) % tabs.length
        : event.key === 'ArrowLeft'
          ? (index + tabs.length - 1) % tabs.length
          : event.key === 'Home'
            ? 0
            : event.key === 'End'
              ? tabs.length - 1
              : null;
    if (next === null) return;
    event.preventDefault();
    selectJournalTab(tabs[next].dataset.journalTab);
    tabs[next].focus({ preventScroll: true });
  });
});
function renderJournal() {
  $('journal-title').textContent = profile.name;
  $('profile-handle').textContent = '@' + profile.username;
  $('journal-username').textContent = '@' + profile.username;
  $('journal-username').title = '@' + profile.username;
  $('profile-bio').textContent = profile.bio;
  $('profile-bio').hidden = !profile.bio;
  $('profile-initial').textContent = Array.from(profile.name)[0];
  document.querySelector('.avatar>span').textContent = Array.from(
    profile.name,
  )[0];
  $('profile-blurbs').textContent = ownPosts.length;
  syncRelationships();
  renderPosts(
    $('journal-posts'),
    ownPosts.filter(
      (post) => post.audience !== 'private' && (isLive(post) || post.pinned),
    ),
  );
  renderPosts(
    $('archive-posts'),
    ownPosts.filter(
      (post) => post.archived || (post.audience !== 'private' && !isLive(post)),
    ),
    true,
  );
  renderPosts(
    $('journal-private-posts'),
    ownPosts.filter((post) => post.audience === 'private' && !post.archived),
    true,
  );
  renderJournalCollections();
  updateJournalFade();
}
function renderPosts(target, posts, archive = false) {
  clearBubbles(target);
  let previous;
  if (!posts.length) {
    target.append(
      element(
        'p',
        'profile-empty',
        target.id === 'journal-private-posts'
          ? 'just for you. your private blurbs will stay here.'
          : archive
            ? 'your older blurbs will find a home here.'
            : 'a little quiet here. new blurbs stay for a day; pin a favourite to keep it.',
      ),
    );
    return;
  }
  [...posts]
    .sort(
      (a, b) =>
        (archive ? 0 : Number(!!b.pinned) - Number(!!a.pinned)) ||
        newestFirst(a, b),
    )
    .forEach((post) => {
      const pinnedGroup = !archive && post.pinned,
        group = pinnedGroup
          ? 'pinned'
          : (post.date || demoDate) + '-' + post.hour;
      if (previous !== group) {
        target.append(
          element(
            'div',
            'hour',
            pinnedGroup
              ? 'pinned'
              : ((post.date || demoDate) === demoDate
                  ? 'Today'
                  : dateLabel.format(new Date(post.date + 'T12:00:00'))) +
                  ' · ' +
                  time(post.hour),
          ),
        );
        previous = group;
      }
      const article = element(
        'article',
        'blurb-card' + (post.isOwn ? ' is-own' : ''),
      );
      const byline = authorLine(post),
        archived = !isLive(post) && !post.pinned,
        isPrivate = post.audience === 'private' || archived;
      byline.querySelector('.own-label')?.remove();
      const visibility = element(
        'span',
        'visibility-label' + (isPrivate ? ' is-private' : ''),
        post.audience === 'private'
          ? 'private'
          : archived
            ? 'only you'
            : post.audience === 'public'
              ? 'public'
              : 'friends',
      );
      visibility.title = archived
        ? 'kept in your private journal'
        : isPrivate
          ? 'only you can see this'
          : post.audience === 'public'
            ? 'visible to everyone'
            : 'shared with your friends';
      byline.append(visibility);
      article.append(byline);
      article.append(journalBody(post));
      article.append(blurbFooter(post, true));
      journalCollectionPosts.set(article, post);
      target.append(article);
      addBubbleOutline(article);
    });
}

function updateJournalFade() {
  for (const journal of [$('journal'), $('archive')]) {
    if (journal.hidden || !journal.clientHeight) continue;
    const remaining = Math.max(
      0,
      journal.scrollHeight - journal.clientHeight - journal.scrollTop,
    );
    journal.style.setProperty(
      '--fade-top',
      Math.min(18, Math.max(0, journal.scrollTop)) + 'px',
    );
    journal.style.setProperty('--fade-bottom', Math.min(44, remaining) + 'px');
  }
}
const journalResize = new ResizeObserver(updateJournalFade);
[
  $('journal'),
  $('discover-people'),
  $('journal-posts'),
  $('journal-liked-posts'),
  $('journal-tagged-posts'),
  $('journal-private-posts'),
  $('archive'),
  $('archive-posts'),
].forEach((panel) => journalResize.observe(panel));
document.addEventListener(
  'scroll',
  (event) => {
    const panel = event.target;
    if (panel === $('journal') || panel === $('archive')) updateJournalFade();
  },
  true,
);

// Journal archive and profile editor controls.
$('view-archive').addEventListener('click', () => {
  renderJournal();
  setView('archive');
  $('archive').scrollTop = 0;
});
$('archive-back').addEventListener('click', () => {
  setView('journal', false);
  $('view-archive').focus({ preventScroll: true });
});

export {
  findJournalCard,
  finishJournalTransition,
  focusJournalCollection,
  journalTab,
  renderJournal,
  renderJournalCollections,
  selectJournalTab,
  updateJournalFade,
};
