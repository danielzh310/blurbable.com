import { showLayer, hideLayer } from '../../shared/motion.js';
import { $, element, onEscape } from '../../shared/dom.js';
import { canRead, identity, isLive, postedAt } from '../../data/post-store.js';
import { profile } from '../../data/people.js';
import { motionQuery } from '../../shell/navigation.js';
import { demoMoment } from '../../data/clock.js';
import { nextReplyId } from '../../data/conversations.js';
import { recordPublicView } from '../reactions/reactions.js';
import { blurbFooter, clearBubbles } from '../blurbs/cards.js';
import { syncOverlays } from '../../shell/overlays.js';
import { refresh, renderExplore } from '../../shell/runtime.js';
import { renderPersonPosts } from '../people/profiles.js';
import { blurbOptions, closeActions } from '../blurbs/actions.js';
import { blurbFeedback, removalMarker } from '../blurbs/feedback.js';

let readingPost = null,
  readOpener = null;

// Saving edits can rebuild the feed while the thread is still open.
// Match the replacement button by post, even when two blurbs have the same text.
const openerPosts = new WeakMap();
function readButton(post, className, text) {
  const button = element('button', className, text);
  button.type = 'button';
  button.setAttribute('aria-haspopup', 'dialog');
  openerPosts.set(button, post);
  return button;
}

const replyDrafts = new WeakMap();
let replyTarget = null,
  replyInline = false;
const replyForm = $('reply-form'),
  replyHome = document.querySelector('.read-sheet');
function saveReplyDraft() {
  if (readingPost)
    replyDrafts.set(readingPost, {
      body: $('reply-body').value,
      target: replyTarget,
      inline: replyInline,
    });
}
function updateReplyComposer() {
  const field = $('reply-body');
  const row = replyInline
    ? replyTarget
      ? $('reply-list').querySelector(
          '[data-reply-id="' + replyTarget.id + '"]',
        )
      : $('read-content').querySelector('.thread-root')
    : null;
  const anchor = row?.querySelector(
    ':scope > .reply-action,:scope > .blurb-footer',
  );
  if (anchor && !replyForm.hidden) {
    if (anchor.nextElementSibling !== replyForm) anchor.after(replyForm);
  } else if (replyForm.parentElement !== replyHome) replyHome.append(replyForm);
  replyForm.classList.toggle('is-inline', !!anchor);
  document.querySelectorAll('#read-viewer .reply-action').forEach((action) => {
    const selected = !!row && action.closest('.reply-row') === row;
    action.setAttribute('aria-expanded', String(selected));
    action.hidden = selected;
  });
  $('reply-target').hidden = !anchor;
  const recipient =
      replyTarget?.author || (readingPost ? identity(readingPost) : null),
    prefix = $('reply-prefix');
  $('reply-target-name').textContent =
    anchor && recipient ? 'reply to @' + recipient.username : '';
  $('reply-profile').textContent = Array.from(profile.name)[0];
  prefix.hidden = !anchor;
  prefix.textContent = anchor && recipient ? '@' + recipient.username : '';
  prefix.title = prefix.textContent;
  prefix.style.maxWidth = Math.max(20, field.clientWidth - 28) + 'px';
  field.style.setProperty(
    '--reply-prefix-width',
    anchor ? prefix.getBoundingClientRect().width + 5 + 'px' : '0px',
  );
  field.placeholder = anchor ? '' : 'leave a little reply…';
  $('send-reply').disabled = !field.value.trim();
  field.style.height = '44px';
  field.style.height = Math.min(100, Math.max(44, field.scrollHeight)) + 'px';
}
window.addEventListener('resize', () => {
  if (!$('read-viewer').hidden) updateReplyComposer();
});
document.querySelectorAll('[data-reply-emoji]').forEach((button) => {
  button.addEventListener('pointerdown', (event) => {
    if (document.activeElement === $('reply-body')) event.preventDefault();
  });
  button.addEventListener('click', () => {
    const field = $('reply-body'),
      emoji = button.dataset.replyEmoji,
      start = field.selectionStart,
      end = field.selectionEnd;
    if (field.value.length - (end - start) + emoji.length > field.maxLength) {
      $('reply-status').textContent = 'keep this reply under 500 characters.';
      return;
    }
    field.setRangeText(emoji, start, end, 'end');
    saveReplyDraft();
    updateReplyComposer();
    $('reply-status').textContent = '';
    field.focus({ preventScroll: true });
  });
});
function beginReply(reply) {
  replyTarget = reply;
  replyInline = true;
  saveReplyDraft();
  updateReplyComposer();
  $('reply-status').textContent = '';
  $('reply-body').focus({ preventScroll: true });
  const scroll = $('read-scroll'),
    bounds = replyForm.getBoundingClientRect(),
    viewport = scroll.getBoundingClientRect();
  if (bounds.bottom > viewport.bottom || bounds.top < viewport.top)
    scroll.scrollTo({
      top: scroll.scrollTop + bounds.top - viewport.top - 12,
      behavior: motionQuery.matches ? 'instant' : 'smooth',
    });
}
function conversationHeading(author, createdAt) {
  const heading = element('div', 'reply-heading'),
    avatar = element('span', 'reply-avatar', Array.from(author.name)[0]),
    byline = element('span', 'reply-identity');
  avatar.setAttribute('aria-hidden', 'true');
  byline.append(
    element('strong', '', author.name),
    element('small', '', '@' + author.username),
  );
  const minutes = Math.max(
      0,
      Math.floor((demoMoment().date.getTime() - createdAt) / 60000),
    ),
    label =
      minutes < 1
        ? 'now'
        : minutes < 60
          ? minutes + 'm'
          : minutes < 1440
            ? Math.floor(minutes / 60) + 'h'
            : Math.floor(minutes / 1440) + 'd';
  const date = element('time', '', label);
  date.dateTime = new Date(createdAt).toISOString();
  date.title = new Date(createdAt).toLocaleString().toLowerCase();
  heading.append(avatar, byline, date);
  return heading;
}
// Move the single composer into the selected branch; do not create competing
// forms.
function renderReplies(addedId) {
  if (replyForm.parentElement !== replyHome) replyHome.append(replyForm);
  const list = $('reply-list'),
    replies = readingPost?.replies || [];
  list.replaceChildren();
  $('reply-title').textContent =
    'replies' + (replies.length ? ' · ' + replies.length : '');
  if (!replies.length) {
    list.append(
      element(
        'p',
        'reply-empty',
        'a little quiet here. leave the first reply.',
      ),
    );
    return;
  }
  const childrenByParent = new Map();
  replies.forEach((reply) => {
    const parent = reply.parentId || null;
    if (!childrenByParent.has(parent)) childrenByParent.set(parent, []);
    childrenByParent.get(parent).push(reply);
  });
  const appendReply = (reply, target) => {
    const row = element('article', 'reply-row');
    row.dataset.replyId = reply.id;
    row.setAttribute('role', 'listitem');
    const heading = conversationHeading(reply.author, reply.createdAt);
    const body = element('p', 'reply-body');
    if (reply.replyTo)
      body.append(
        element('span', 'reply-to', '@' + reply.replyTo.username + ' '),
      );
    body.append(document.createTextNode(reply.body));
    const action = element('button', 'reply-action', 'reply');
    action.type = 'button';
    action.setAttribute('aria-label', 'reply to ' + reply.author.name);
    action.setAttribute('aria-controls', 'reply-form');
    action.setAttribute('aria-expanded', 'false');
    action.addEventListener('click', () => beginReply(reply));
    row.append(heading, body, action);
    target.append(row);
    const children = childrenByParent.get(reply.id) || [];
    if (children.length) {
      const branch = element('div', 'reply-children');
      branch.setAttribute('role', 'list');
      branch.setAttribute('aria-label', 'replies to ' + reply.author.name);
      row.append(branch);
      children.forEach((child) => appendReply(child, branch));
    }
    if (reply.id === addedId && !motionQuery.matches)
      row.animate(
        [
          { opacity: 0, transform: 'translateY(6px)' },
          { opacity: 1, transform: 'translateY(0)' },
        ],
        { duration: 220, easing: 'ease-out' },
      );
    return row;
  };
  (childrenByParent.get(null) || []).forEach((reply) =>
    appendReply(reply, list),
  );
}
$('reply-body').addEventListener('input', () => {
  saveReplyDraft();
  updateReplyComposer();
  $('reply-status').textContent = '';
});
$('cancel-reply').addEventListener('click', () => {
  replyTarget = null;
  replyInline = false;
  saveReplyDraft();
  updateReplyComposer();
  $('reply-body').focus({ preventScroll: true });
});
$('reply-form').addEventListener('submit', (event) => {
  event.preventDefault();
  if (!readingPost || replyForm.hidden) return;
  if (!isLive(readingPost)) {
    $('reply-status').textContent = 'this blurb has had its day.';
    return;
  }
  const body = $('reply-body').value.trim().toLowerCase();
  if (!body || body.length > 500) {
    $('reply-status').textContent = body
      ? 'keep this reply under 500 characters.'
      : 'a few words first.';
    return;
  }
  const reply = {
    id: nextReplyId(),
    author: profile,
    body,
    createdAt: demoMoment().date.getTime(),
    parentId: replyTarget?.id || null,
    replyTo:
      replyTarget?.author || (replyInline ? identity(readingPost) : undefined),
  };
  (readingPost.replies ||= []).push(reply);
  replyTarget = null;
  replyInline = false;
  $('reply-body').value = '';
  saveReplyDraft();
  updateReplyComposer();
  renderReplies(reply.id);
  $('reply-status').textContent = 'reply added.';
  const row = $('reply-list').querySelector(
      '[data-reply-id="' + reply.id + '"]',
    ),
    scroll = $('read-scroll');
  const top =
    row.getBoundingClientRect().top -
    scroll.getBoundingClientRect().top +
    scroll.scrollTop;
  scroll.scrollTo({
    top: Math.max(0, top - 16),
    behavior: motionQuery.matches ? 'instant' : 'smooth',
  });
  $('reply-body').focus({ preventScroll: true });
});
function blockReplyInsertion(event) {
  event.preventDefault();
  $('reply-status').textContent = 'type it here. pasting is off for replies.';
}
['paste', 'drop'].forEach((type) =>
  $('reply-body').addEventListener(type, blockReplyInsertion),
);
$('reply-body').addEventListener('beforeinput', (event) => {
  if (
    event.inputType?.startsWith('insertFromPaste') ||
    event.inputType === 'insertFromDrop'
  )
    blockReplyInsertion(event);
});
function openRead(post, opener) {
  if (!canRead(post)) return;
  if (replyForm.parentElement !== replyHome) replyHome.append(replyForm);
  const canReply = isLive(post) && post.audience !== 'private';
  if (canReply) recordPublicView(post);
  replyForm.hidden = !canReply;
  readingPost = post;
  readOpener = opener;
  clearBubbles($('read-content'));
  const card = element('article', 'reply-row thread-root'),
    footer = blurbFooter(post),
    reply = element('button', 'reply-action', 'reply');
  reply.type = 'button';
  reply.setAttribute('aria-label', 'reply to blurb by ' + identity(post).name);
  reply.setAttribute('aria-controls', 'reply-form');
  reply.setAttribute('aria-expanded', 'false');
  reply.addEventListener('click', () => beginReply(null));
  if (canReply) footer.append(reply);
  const heading = conversationHeading(identity(post), postedAt(post));
  const edited = element('span', 'edited-label', ' · edited');
  edited.hidden = !post.edited;
  heading.querySelector('time').append(edited);
  const body = element('p', 'reply-body', post.body);
  heading.append(
    blurbOptions(post, (kind, message) => {
      const markRemoval = post.hidden && removalMarker(readOpener);
      if (kind === 'edit') {
        body.textContent = post.body;
        edited.hidden = false;
      }
      refresh();
      renderExplore();
      if (!$('person-viewer').hidden) renderPersonPosts();
      if (kind !== 'edit') closeRead();
      if (markRemoval) markRemoval(message);
      else blurbFeedback(message);
    }),
  );
  card.append(heading, body, footer);
  const topics = $('read-topics');
  topics.replaceChildren();
  topics.hidden = !post.topics?.length;
  (post.topics || []).forEach((topic) => {
    const tag = element('span', '', '#' + topic);
    tag.setAttribute('role', 'listitem');
    topics.append(tag);
  });
  $('read-content').append(card);
  $('read-viewer').setAttribute('aria-label', 'blurb by ' + post.name);
  const draft = replyDrafts.get(post);
  replyTarget = draft?.target || null;
  replyInline = canReply && !!draft?.inline;
  $('reply-body').value = draft?.body || '';
  $('reply-status').textContent = '';
  renderReplies();
  const thread = $('reply-list').closest('.reply-thread');
  thread.hidden = !canReply && !post.replies?.length;
  thread.classList.toggle('is-readonly', !canReply);
  showLayer($('read-viewer'), readOpener);
  $('read-scroll').scrollTop = 0;
  updateReplyComposer();
  syncOverlays();
  $('read-viewer').focus({ preventScroll: true });
}
function closeRead() {
  closeActions(false);
  saveReplyDraft();
  if (replyForm.parentElement !== replyHome) replyHome.append(replyForm);
  hideLayer($('read-viewer'), readOpener, () => {
    clearBubbles($('read-content'));
    $('reply-list').replaceChildren();
  });
  syncOverlays();
  if (!readOpener?.isConnected && readingPost) {
    readOpener = [
      ...document.querySelectorAll('button[aria-haspopup="dialog"]'),
    ].find(
      (button) =>
        openerPosts.get(button) === readingPost &&
        !button.closest('[hidden],[inert]'),
    );
  }
  readingPost = null;
  if (readOpener) readOpener.focus({ preventScroll: true });
  else if (!$('person-viewer').hidden)
    $('person-title').focus({ preventScroll: true });
  else
    document
      .querySelector('.view:not([hidden]) h1')
      ?.focus({ preventScroll: true });
  readOpener = null;
}
$('close-read').addEventListener('click', closeRead);
$('read-viewer').addEventListener('click', (event) => {
  if (event.target === $('read-viewer')) closeRead();
});
onEscape($('blurb-actions'), () => closeActions());
onEscape($('read-viewer'), closeRead);
$('read-viewer').addEventListener('keydown', (event) => {
  if (
    event.key === 'Enter' &&
    (event.ctrlKey || event.metaKey) &&
    event.target === $('reply-body')
  ) {
    event.preventDefault();
    $('reply-form').requestSubmit();
  }
  if (event.key === 'Tab') {
    const controls = [
        ...$('read-viewer').querySelectorAll('button,textarea'),
      ].filter(
        (control) =>
          !control.disabled &&
          !control.closest('[hidden],[inert]') &&
          control.getClientRects().length,
      ),
      index = controls.indexOf(document.activeElement);
    event.preventDefault();
    controls[
      index < 0
        ? event.shiftKey
          ? controls.length - 1
          : 0
        : (index + (event.shiftKey ? -1 : 1) + controls.length) %
          controls.length
    ].focus();
  }
});

export { closeRead, openRead, readButton, readingPost };
