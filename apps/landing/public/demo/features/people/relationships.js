import { people, profile } from '../../data/people.js';
import { $, element } from '../../shared/dom.js';
import { renderPersonPosts, selectedPerson } from './profiles.js';
import { renderPeople } from './friends-list.js';

// Friends and profile discovery
// Keeps add/follow-back/request states synchronized wherever a person appears.
const followButtons = new WeakMap(),
  relationshipLabels = new WeakMap();

function updateFollowButton(button, person) {
  button.dataset.followState = person.following;
  button.textContent =
    person.following === 'following'
      ? 'following'
      : person.following === 'requested'
        ? 'requested'
        : person.followsYou
          ? 'follow back'
          : 'follow';
  const action =
    person.following === 'following'
      ? 'unfollow'
      : person.following === 'requested'
        ? 'cancel follow request to'
        : person.isPrivate
          ? 'request to follow'
          : 'follow';
  button.setAttribute(
    'aria-label',
    action + ' ' + person.name + (person.isPrivate ? ', private profile' : ''),
  );
  button.title =
    person.following === 'requested'
      ? 'waiting for approval; tap to cancel'
      : person.following === 'following'
        ? 'tap to unfollow'
        : person.isPrivate
          ? 'send a follow request'
          : 'follow ' + person.name;
  if (button.dataset.discovery === 'true') {
    button.textContent =
      person.following === 'following'
        ? 'added'
        : person.following === 'requested'
          ? 'requested'
          : 'add';
    button.setAttribute(
      'aria-label',
      (person.following === 'following'
        ? 'remove '
        : person.following === 'requested'
          ? 'cancel request to '
          : person.isPrivate
            ? 'request to add '
            : 'add ') + person.name,
    );
    button.title =
      person.following === 'following'
        ? 'tap to remove'
        : person.following === 'requested'
          ? 'waiting for approval; tap to cancel'
          : person.isPrivate
            ? 'send a request'
            : 'add ' + person.name;
  }
}
function updateRelationshipLabel(label, person) {
  label.textContent = person.followsYou
    ? person.following === 'following'
      ? 'mutual'
      : 'follows you'
    : person.isPrivate
      ? 'private'
      : '';
}
function syncRelationships() {
  profile.friends = people.filter(
    (person) => person.followsYou || person.following === 'following',
  ).length;
  $('profile-friends').textContent = profile.friends;
  $('open-people').setAttribute(
    'aria-label',
    'view ' + profile.friends + ' friends',
  );
  document.querySelectorAll('.follow-button').forEach((button) => {
    const person = followButtons.get(button);
    if (person) updateFollowButton(button, person);
  });
  document.querySelectorAll('.relationship-label').forEach((label) => {
    const person = relationshipLabels.get(label);
    if (person) updateRelationshipLabel(label, person);
  });
}
function createFollowButton(person) {
  const button = element('button', 'follow-button');
  button.type = 'button';
  button.dataset.person = person.username;
  followButtons.set(button, person);
  updateFollowButton(button, person);
  button.addEventListener('click', () => {
    const prior = person.following;
    person.following =
      prior === 'none'
        ? person.isPrivate
          ? 'requested'
          : 'following'
        : 'none';
    const message =
      person.following === 'requested'
        ? 'request sent to ' + person.name + '.'
        : person.following === 'following'
          ? 'you are following ' + person.name + '.'
          : prior === 'requested'
            ? 'follow request cancelled.'
            : 'you unfollowed ' + person.name + '.';
    $('people-status').textContent = message;
    $('activity-status').textContent = message;
    if (button.dataset.discovery === 'true')
      $('discovery-status').textContent =
        person.following === 'requested'
          ? 'request sent to ' + person.name + '.'
          : person.following === 'following'
            ? person.name + ' added.'
            : prior === 'requested'
              ? 'request cancelled.'
              : person.name + ' removed.';
    if (!$('person-viewer').hidden && selectedPerson === person)
      $('person-status').textContent =
        $('discovery-status').textContent || message;
    syncRelationships();
    if (!$('person-viewer').hidden && selectedPerson === person)
      renderPersonPosts();
    if (!$('people-viewer').hidden) {
      const hadFocus = document.activeElement === button;
      renderPeople();
      if (hadFocus)
        (
          [...$('people-list').querySelectorAll('.follow-button')].find(
            (other) => other.dataset.person === person.username,
          ) ||
          $('people-list').querySelector('button') ||
          $('people-title')
        ).focus({ preventScroll: true });
    }
  });
  return button;
}

const canTag = (person) =>
  people.includes(person) &&
  person.followsYou &&
  person.following === 'following';

export {
  canTag,
  createFollowButton,
  relationshipLabels,
  syncRelationships,
  updateFollowButton,
  updateRelationshipLabel,
};
