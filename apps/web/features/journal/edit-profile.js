import {
  cleanLabel,
  personQuery,
  fieldCheck,
  validateFields,
} from '../../shared/fields.js';
import { $, onEscape } from '../../shared/dom.js';
import { profile, reservedUsernames } from '../../data/people.js';
import { setView } from '../../shell/navigation.js';
import { ownPosts } from '../../data/posts.js';
import { refresh } from '../../shell/runtime.js';

const nameField = $('profile-name-input');
const handle = $('profile-username-input');
const bioField = $('profile-bio-input');
const nameCheck = fieldCheck(nameField, 'name-error', () => {
  const name = cleanLabel(nameField.value);
  return name && name.length <= 50 ? '' : 'add your name, up to 50 characters.';
});
const handleCheck = fieldCheck(handle, 'username-error', () => {
  const username = personQuery(handle.value);
  if (!/^[a-z0-9][a-z0-9._]{2,23}$/.test(username))
    return 'use 3–24 letters, numbers, dots or underscores. start with a letter or number.';
  return reservedUsernames.has(username)
    ? 'that username is taken. try another.'
    : '';
});
const bioCheck = fieldCheck(bioField, 'bio-error', () =>
  bioField.value.trim().length > 160 ? 'keep your bio to 160 characters.' : '',
);

$('edit-profile').addEventListener('click', () => {
  nameField.value = profile.name;
  handle.value = profile.username;
  bioField.value = profile.bio;
  for (const field of [nameCheck, handleCheck, bioCheck]) field.recheck();
  setView('profile-edit');
  $('profile-edit').scrollTop = 0;
});
function cancelProfileEdit() {
  setView('journal', false);
  $('edit-profile').focus({ preventScroll: true });
}
$('profile-cancel').addEventListener('click', cancelProfileEdit);
onEscape($('profile-edit'), cancelProfileEdit);
$('profile-form').addEventListener('submit', (event) => {
  event.preventDefault();
  if (!validateFields(nameCheck, handleCheck, bioCheck)) return;
  const name = cleanLabel(nameField.value).toLowerCase();
  const username = personQuery(handle.value);
  const bio = bioField.value.trim().toLowerCase();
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
