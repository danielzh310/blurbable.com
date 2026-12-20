import { $ } from '../../shared/dom.js';
import { profile, reservedUsernames } from '../../data/people.js';
import { setView } from '../../shell/navigation.js';
import { ownPosts } from '../../data/posts.js';
import { refresh } from '../../shell/runtime.js';

$('edit-profile').addEventListener('click', () => {
  $('profile-name-input').value = profile.name;
  $('profile-username-input').value = profile.username;
  $('profile-bio-input').value = profile.bio;
  $('profile-status').textContent = '';
  $('profile-form')
    .querySelectorAll('[aria-invalid]')
    .forEach((field) => field.removeAttribute('aria-invalid'));
  setView('profile-edit');
  $('profile-edit').scrollTop = 0;
});
function cancelProfileEdit() {
  setView('journal', false);
  $('edit-profile').focus({ preventScroll: true });
}
$('profile-cancel').addEventListener('click', cancelProfileEdit);
$('profile-edit').addEventListener('keydown', (event) => {
  if (event.key === 'Escape') {
    event.preventDefault();
    cancelProfileEdit();
  }
});
$('profile-form').addEventListener('input', (event) => {
  $('profile-status').textContent = '';
  event.target.removeAttribute('aria-invalid');
});
$('profile-form').addEventListener('submit', (event) => {
  event.preventDefault();
  const name = $('profile-name-input')
      .value.trim()
      .replace(/\s+/g, ' ')
      .toLowerCase(),
    username = $('profile-username-input')
      .value.trim()
      .replace(/^@/, '')
      .toLowerCase(),
    bio = $('profile-bio-input').value.trim().toLowerCase();
  function invalid(field, message) {
    $('profile-status').textContent = message;
    $(field).setAttribute('aria-invalid', 'true');
    $(field).focus();
  }
  if (!name || name.length > 50) {
    invalid('profile-name-input', 'add your name, up to 50 characters.');
    return;
  }
  if (!/^[a-z0-9][a-z0-9._]{2,23}$/.test(username)) {
    invalid(
      'profile-username-input',
      'use 3–24 letters, numbers, dots or underscores. start with a letter or number.',
    );
    return;
  }
  if (reservedUsernames.has(username)) {
    invalid(
      'profile-username-input',
      'that username is already used in this demo. try another.',
    );
    return;
  }
  if (bio.length > 160) {
    invalid('profile-bio-input', 'keep your bio under 160 characters.');
    return;
  }
  Object.assign(profile, { name, username, bio });
  ownPosts.forEach((post) => {
    post.name = name;
    post.username = username;
  });
  refresh();
  setView('journal');
  $('journal').scrollTop = 0;
  $('profile-pin-status').textContent = 'profile updated.';
});
