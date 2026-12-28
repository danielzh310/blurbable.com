import { $, onEscape } from '../../shared/dom.js';
import { closeTagPicker, draftTags, renderDraftTags } from './tags.js';
import { demoMoment, hourMs, usedPhotoHours } from '../../data/clock.js';
import { clearDraftPhoto, draftPhoto, photoLoading } from '../photos/photos.js';
import {
  blurbCharacterLimit,
  lastSentPost,
  postingWait,
  saveBlurb,
} from '../../data/post-store.js';
import { selectJournalTab } from '../journal/journal.js';
import { setView } from '../../shell/navigation.js';
import { canTag } from '../people/relationships.js';
import { refresh } from '../../shell/runtime.js';
import { postingRing } from '../blurbs/posting-ring.js';

// Posts are saved locally in one step. Only photo processing is asynchronous.
const audienceOptions = [...document.querySelectorAll('[data-audience]')];
function closeAudience(restoreFocus = true) {
  if ($('audience-menu').hidden) return;
  $('audience-menu').hidden = true;
  $('audience-toggle').setAttribute('aria-expanded', 'false');
  if (restoreFocus) $('audience-toggle').focus({ preventScroll: true });
}
function openAudience(index) {
  closeTagPicker(false);
  $('audience-menu').hidden = false;
  $('audience-toggle').setAttribute('aria-expanded', 'true');
  const selected = audienceOptions.findIndex(
    (option) => option.dataset.audience === $('entry-audience').value,
  );
  audienceOptions[index ?? Math.max(0, selected)].focus({
    preventScroll: true,
  });
}
$('audience-toggle').addEventListener('click', () => {
  $('audience-menu').hidden ? openAudience() : closeAudience();
});
$('audience-toggle').addEventListener('keydown', (event) => {
  if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
    event.preventDefault();
    openAudience(event.key === 'ArrowDown' ? 0 : audienceOptions.length - 1);
  }
});
audienceOptions.forEach((option) =>
  option.addEventListener('click', () => {
    $('entry-audience').value = option.dataset.audience;
    updateComposer();
    closeAudience();
  }),
);
onEscape($('audience-menu'), () => closeAudience());
$('audience-menu').addEventListener('keydown', (event) => {
  const index = audienceOptions.indexOf(document.activeElement);
  if (event.key === 'Tab') {
    closeAudience();
  } else if (['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) {
    event.preventDefault();
    const next =
      event.key === 'Home'
        ? 0
        : event.key === 'End'
          ? audienceOptions.length - 1
          : (index +
              (event.key === 'ArrowDown' ? 1 : -1) +
              audienceOptions.length) %
            audienceOptions.length;
    audienceOptions[next].focus();
  }
});
document.addEventListener('pointerdown', (event) => {
  if (!$('audience-picker').contains(event.target)) closeAudience(false);
});
$('audience-picker').addEventListener('focusout', (event) => {
  if (!$('audience-picker').contains(event.relatedTarget)) closeAudience(false);
});
$('entry-body').maxLength = blurbCharacterLimit;
function updateCharacterMeter() {
  const value = $('entry-body').value,
    count = Math.max(value.length, value.trim().toLowerCase().length),
    remaining = blurbCharacterLimit - count,
    meter = $('character-meter');
  meter.dataset.state =
    remaining <= 0 ? 'full' : remaining <= 20 ? 'near' : 'normal';
  meter.setAttribute(
    'aria-valuenow',
    String(Math.min(count, blurbCharacterLimit)),
  );
  meter.setAttribute(
    'aria-valuetext',
    remaining >= 0
      ? remaining + ' characters remaining'
      : -remaining + ' characters over the limit',
  );
  $('character-status').textContent = meter.getAttribute('aria-valuetext');
  $('characters-remaining').textContent = String(remaining);
  $('character-ring').style.strokeDashoffset = String(
    1 - Math.min(count / blurbCharacterLimit, 1),
  );
  if (remaining < 0) $('entry-body').setAttribute('aria-invalid', 'true');
  return count;
}
const updateRing = postingRing($('note-sent'), updateComposer);
function updateComposer() {
  const used = postingWait() > 0,
    isPrivate = $('entry-audience').value === 'private',
    count = updateCharacterMeter();
  $('write-window-title').textContent = used
    ? 'a little piece of your day, kept.'
    : 'a tiny thought is plenty.';
  $('composer').hidden = used;
  $('note-sent').hidden = !used;
  updateRing();
  $('publish').disabled =
    photoLoading ||
    used ||
    count > blurbCharacterLimit ||
    !$('entry-body').value.trim();
  $('publish-label').textContent = isPrivate ? 'save blurb' : 'send blurb';
  $('photo-alt').readOnly = photoLoading;
  $('add-photo').disabled = photoLoading;
  $('tag-toggle').hidden = isPrivate;
  if (isPrivate) {
    draftTags.clear();
    closeTagPicker(false);
    renderDraftTags();
  }
  $('audience-label').textContent = isPrivate ? 'for you' : 'for friends';
  $('audience-toggle').setAttribute(
    'aria-label',
    'audience: ' + (isPrivate ? 'for you, private' : 'for friends'),
  );
  audienceOptions.forEach((option) =>
    option.setAttribute(
      'aria-checked',
      String(option.dataset.audience === $('entry-audience').value),
    ),
  );
  const sentPrivate = lastSentPost?.audience === 'private';
  $('sent-title').textContent = sentPrivate ? 'just for you.' : 'out there.';
  $('sent-copy').textContent = sentPrivate
    ? 'saved privately in your journal.'
    : lastSentPost?.audience === 'public'
      ? 'shared with everyone.'
      : 'shared with your friends.';
  $('back-to-friends').textContent = sentPrivate
    ? 'view your journal'
    : 'view in explore';
  if (lastSentPost?.archived) {
    $('sent-title').textContent = 'archived.';
    $('sent-copy').textContent = 'only you can see this blurb.';
    $('back-to-friends').textContent = 'view archive';
  }
}
function clearComposeError() {
  $('compose-status').textContent = '';
  $('entry-body').removeAttribute('aria-invalid');
}
function composeError(message, field) {
  $('compose-status').textContent = message;
  if (field) {
    $(field).setAttribute('aria-invalid', 'true');
    $(field).focus();
  }
}

$('back-to-friends').addEventListener('click', () => {
  if (!lastSentPost || lastSentPost.archived) {
    setView(lastSentPost ? 'archive' : 'journal');
    return;
  }
  if (lastSentPost?.audience === 'private') {
    selectJournalTab('private');
    setView('journal');
    $('journal').scrollTop = 0;
    return;
  }
  setView('explore');
});
$('composer').addEventListener('submit', (event) => {
  event.preventDefault();
  const body = $('entry-body').value.trim().toLowerCase();
  if ($('composer').hidden || photoLoading) return;
  clearComposeError();
  const moment = demoMoment();
  if (postingWait(moment)) {
    composeError('this little moment already has a blurb.');
    return;
  }
  if (!body) {
    composeError('a few words first.', 'entry-body');
    return;
  }
  if (
    $('entry-body').value.length > blurbCharacterLimit ||
    body.length > blurbCharacterLimit
  ) {
    composeError('keep this one to 140 characters.', 'entry-body');
    return;
  }
  const hourSlot = Math.floor(moment.date.getTime() / hourMs);
  if (draftPhoto && usedPhotoHours.has(hourSlot)) {
    composeError('let this one be words. your photo already has its moment.');
    return;
  }
  closeAudience(false);
  closeTagPicker(false);
  const audience =
    $('entry-audience').value === 'private' ? 'private' : 'friends';
  saveBlurb(moment, body, audience, {
    photo: draftPhoto,
    photoAlt: $('photo-alt').value,
    tags: audience === 'private' ? [] : [...draftTags].filter(canTag),
  });
  draftTags.clear();
  renderDraftTags();
  if (draftPhoto) usedPhotoHours.add(hourSlot);
  clearDraftPhoto(false);
  $('composer').reset();
  $('entry-audience').value = audience;
  refresh();
  updateComposer();
  if (!$('write').hidden && !$('note-sent').hidden)
    $('sent-title').focus({ preventScroll: true });
});

$('entry-body').addEventListener('input', () => {
  clearComposeError();
  updateComposer();
});
$('entry-audience').addEventListener('change', updateComposer);

export { clearComposeError, closeAudience, composeError, updateComposer };
