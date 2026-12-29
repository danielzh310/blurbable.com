import { showLayer, hideLayer, stagger } from '../../shared/motion.js';
import { $, element } from '../../shared/dom.js';
import {
  createFollowButton,
  relationshipLabels,
  updateRelationshipLabel,
} from './relationships.js';
import { people } from '../../data/people.js';
import { syncOverlays } from '../../shell/overlays.js';

let peopleFilter = 'all';

function personIdentity(person) {
  const line = element('div', 'request-person'),
    avatar = element('span', 'avatar', person.name[0]),
    info = element('div'),
    name = element('div', 'people-name'),
    label = element('span', 'relationship-label');
  avatar.setAttribute('aria-hidden', 'true');
  relationshipLabels.set(label, person);
  updateRelationshipLabel(label, person);
  name.append(element('strong', '', person.name), label);
  info.append(name, element('small', '', '@' + person.username));
  line.append(avatar, info);
  return line;
}
function renderPeople() {
  const list = $('people-list'),
    scroll = list.scrollTop;
  list.replaceChildren();
  const shown = people.filter((person) =>
    peopleFilter === 'following'
      ? person.following === 'following'
      : peopleFilter === 'followers'
        ? person.followsYou
        : person.followsYou || person.following !== 'none',
  );
  if (!shown.length)
    list.append(element('p', 'activity-empty', 'no one here just yet.'));
  shown.forEach((person) => {
    const row = element('div', 'people-row');
    row.append(personIdentity(person), createFollowButton(person));
    list.append(row);
  });
  list.scrollTop = scroll;
  document
    .querySelectorAll('[data-people-filter]')
    .forEach((button) =>
      button.setAttribute(
        'aria-pressed',
        String(button.dataset.peopleFilter === peopleFilter),
      ),
    );
}
$('open-people').addEventListener('click', () => {
  peopleFilter = 'all';
  $('people-status').textContent = '';
  renderPeople();
  showLayer($('people-viewer'), $('open-people'));
  stagger($('people-viewer'), '.people-row');
  $('people-list').scrollTop = 0;
  syncOverlays();
  $('people-title').focus({ preventScroll: true });
});
function closePeople() {
  hideLayer($('people-viewer'), $('open-people'));
  syncOverlays();
  $('open-people').focus({ preventScroll: true });
}
$('close-people').addEventListener('click', closePeople);
$('people-viewer').addEventListener('click', (event) => {
  if (event.target === $('people-viewer')) closePeople();
});
$('people-viewer').addEventListener('keydown', (event) => {
  if (event.key === 'Escape') {
    event.preventDefault();
    closePeople();
  }
  if (event.key === 'Tab') {
    const controls = [...$('people-viewer').querySelectorAll('button')],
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
document.querySelectorAll('[data-people-filter]').forEach((button) =>
  button.addEventListener('click', () => {
    peopleFilter = button.dataset.peopleFilter;
    renderPeople();
    $('people-list').scrollTop = 0;
  }),
);

export { personIdentity, renderPeople };
