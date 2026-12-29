import { stagger } from '../shared/motion.js';
import {
  finishJournalTransition,
  renderJournalCollections,
  updateJournalFade,
} from '../features/journal/journal.js';
import { stopPeopleScroll } from '../features/people/discovery.js';
import { chats, closeCheckIn, renderExplore } from './runtime.js';
import { $, onEscape } from '../shared/dom.js';
import { closePerson } from '../features/people/profiles.js';
import {
  closeLikes,
  hideLikesPreview,
} from '../features/reactions/reactions.js';
import { closeAudience, updateComposer } from '../features/write/composer.js';
import { closeTagPicker } from '../features/write/tags.js';

const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
motionQuery.addEventListener('change', () => {
  finishJournalTransition();
  stopPeopleScroll();
});

function setView(name, focus = true) {
  if (name !== 'explore') closeCheckIn();
  if (name !== 'journal') stopPeopleScroll();
  if (!$('person-viewer').hidden) closePerson();
  hideLikesPreview();
  if (!$('likes-viewer').hidden) closeLikes();
  finishJournalTransition();
  closeAudience(false);
  closeTagPicker(false);
  document.querySelector('.phone').dataset.view = name;
  document.querySelectorAll('.view').forEach((el) => {
    el.hidden = el.id !== name;
    el.inert = el.hidden;
  });
  const tab = ['archive', 'profile-edit', 'settings'].includes(name)
    ? 'journal'
    : name;
  const navigation = document.querySelector('.bottom-nav');
  navigation.querySelectorAll('button[data-view]').forEach((button) => {
    if (button.dataset.view === tab)
      button.setAttribute('aria-current', 'page');
    else button.removeAttribute('aria-current');
  });
  $('activity-toggle').setAttribute(
    'aria-expanded',
    String(name === 'activity'),
  );
  if (name === 'activity') stagger($(name), '.request-card, .activity-like');
  if (name === 'settings') stagger($(name), '.settings-group');
  if (name === 'journal' || name === 'archive') updateJournalFade();
  if (name === 'journal') renderJournalCollections();
  if (name === 'friends') chats.showInbox();
  if (name === 'write') updateComposer();
  if (name === 'explore') renderExplore();
  if (focus) $(name + '-title').focus({ preventScroll: true });
}
$('open-settings').addEventListener('click', () => setView('settings'));
$('open-profile').addEventListener('click', () => {
  setView('journal');
  $('journal').scrollTop = 0;
});
$('settings-edit-profile').addEventListener('click', () =>
  $('edit-profile').click(),
);

document.querySelectorAll('.bottom-nav button[data-view]').forEach((button) => {
  button.addEventListener('click', () => {
    const name = button.dataset.view;
    // Chats can also be showing the new-chat picker, where tapping the
    // current tab should still return to the inbox.
    if ($(name).hidden || name === 'friends') setView(name);
  });
});
$('journal-write').addEventListener('click', () => setView('write'));
onEscape($('write'), () => {
  setView('journal', false);
  $('journal-write').focus({ preventScroll: true });
});

export { motionQuery, setView };
