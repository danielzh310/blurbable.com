import { $, element } from '../../shared/dom.js';
import { suggestedPeople } from '../../data/people.js';
import { openPerson } from './profiles.js';
import { createFollowButton, updateFollowButton } from './relationships.js';
import { motionQuery } from '../../shell/navigation.js';

function renderSuggestedPeople() {
  stopPeopleScroll();
  const list = $('suggested-people'),
    scroll = list.scrollLeft;
  list.replaceChildren();
  suggestedPeople.forEach((person) => {
    const card = element('article', 'suggested-person');
    card.setAttribute('role', 'listitem');
    const open = element('button', 'suggested-profile-open');
    open.type = 'button';
    open.setAttribute('aria-label', 'view profile of ' + person.name);
    open.setAttribute('aria-haspopup', 'dialog');
    open.setAttribute('aria-controls', 'person-viewer');
    open.addEventListener('click', () => openPerson(person, open));
    card.append(open);
    const avatar = element('span', 'avatar', Array.from(person.name)[0]);
    avatar.setAttribute('aria-hidden', 'true');
    const button = createFollowButton(person);
    button.dataset.discovery = 'true';
    updateFollowButton(button, person);
    card.append(
      avatar,
      element('strong', '', person.name),
      element('small', '', '@' + person.username),
      element(
        'span',
        'suggestion-context',
        person.isPrivate ? 'private profile' : 'suggested friend',
      ),
      button,
    );
    list.append(card);
  });
  list.scrollLeft = scroll;
}
$('discover-people-toggle').addEventListener('click', () => {
  const button = $('discover-people-toggle'),
    panel = $('discover-people'),
    open = button.getAttribute('aria-expanded') !== 'true';
  if (open) renderSuggestedPeople();
  else {
    stopPeopleScroll();
    if (panel.contains(document.activeElement))
      button.focus({ preventScroll: true });
  }
  button.setAttribute('aria-expanded', String(open));
  panel.inert = !open;
  panel.setAttribute('aria-hidden', String(!open));
  panel.classList.toggle('is-open', open);
});
$('discover-people').addEventListener('keydown', (event) => {
  if (event.key === 'Escape') {
    event.preventDefault();
    $('discover-people-toggle').click();
    $('discover-people-toggle').focus({ preventScroll: true });
  }
});
let edgeMotion;
let peopleScrollFrame = 0,
  peopleScrollTarget = 0,
  peopleScrollTime = 0,
  peopleScrollDirection = 0;
function stopPeopleScroll() {
  if (motionQuery.matches) edgeMotion?.cancel();
  cancelAnimationFrame(peopleScrollFrame);
  peopleScrollFrame = 0;
  peopleScrollDirection = 0;
}
function animatePeopleScroll(now) {
  const list = $('suggested-people'),
    elapsed = Math.min(40, now - peopleScrollTime);
  peopleScrollTime = now;
  peopleScrollTarget = Math.max(
    0,
    Math.min(list.scrollWidth - list.clientWidth, peopleScrollTarget),
  );
  const remaining = peopleScrollTarget - list.scrollLeft;
  if (Math.abs(remaining) < 2.5) {
    list.scrollLeft = peopleScrollTarget;
    // Yield subsequent wheel events to the page at either end of the strip.
    if (
      !motionQuery.matches &&
      (peopleScrollTarget === 0 ||
        peopleScrollTarget === list.scrollWidth - list.clientWidth)
    ) {
      const distance = -peopleScrollDirection * 6;
      edgeMotion = list.animate(
        [
          { translate: 'none' },
          { translate: distance + 'px 0', offset: 0.32 },
          { translate: 'none' },
        ],
        { duration: 245, easing: 'ease-in-out' },
      );
    }
    peopleScrollFrame = 0;
    return;
  }
  const step = Math.max(1, Math.abs(remaining) * (1 - Math.exp(-elapsed / 55)));
  list.scrollLeft += Math.sign(remaining) * Math.min(Math.abs(remaining), step);
  peopleScrollFrame = requestAnimationFrame(animatePeopleScroll);
}
$('suggested-people').addEventListener(
  'wheel',
  (event) => {
    const list = $('suggested-people');
    if (
      event.ctrlKey ||
      Math.abs(event.deltaX) >= Math.abs(event.deltaY) ||
      (event.deltaY < 0
        ? list.scrollLeft <= 0
        : list.scrollLeft >= list.scrollWidth - list.clientWidth - 1)
    ) {
      stopPeopleScroll();
      return;
    }
    event.preventDefault();
    const unit =
      event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? list.clientWidth : 1;
    const direction = Math.sign(event.deltaY);
    if (!peopleScrollFrame || direction !== peopleScrollDirection)
      peopleScrollTarget = list.scrollLeft;
    peopleScrollDirection = direction;
    peopleScrollTarget = Math.max(
      0,
      Math.min(
        list.scrollWidth - list.clientWidth,
        peopleScrollTarget + event.deltaY * unit,
      ),
    );
    if (motionQuery.matches) {
      stopPeopleScroll();
      list.scrollLeft = peopleScrollTarget;
      return;
    }
    if (!peopleScrollFrame) {
      peopleScrollTime = performance.now();
      peopleScrollFrame = requestAnimationFrame(animatePeopleScroll);
    }
  },
  { passive: false },
);
$('suggested-people').addEventListener('pointerdown', stopPeopleScroll, {
  passive: true,
});
window.addEventListener('resize', stopPeopleScroll);

export { stopPeopleScroll };
