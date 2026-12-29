import { showLayer, hideLayer } from '../../shared/motion.js';
import { $, element } from '../../shared/dom.js';
import {
  addBubbleOutline,
  blurbFooter,
  clearBubbles,
} from '../blurbs/cards.js';
import { publicPosts } from '../../data/posts.js';
import { isLive, newestFirst } from '../../data/post-store.js';
import { openRead, readButton } from '../replies/replies.js';
import { stopPeopleScroll } from './discovery.js';
import { createFollowButton, updateFollowButton } from './relationships.js';
import { syncOverlays } from '../../shell/overlays.js';

let selectedPerson = null,
  personOpener = null;
function renderPersonPosts() {
  if (!selectedPerson) return;
  const target = $('person-posts'),
    restoreFocus = target.contains(document.activeElement);
  clearBubbles(target);
  const locked =
    selectedPerson.isPrivate && selectedPerson.following !== 'following';
  const posts = locked
    ? []
    : publicPosts
        .filter(
          (post) =>
            post.audience === 'public' &&
            post.username === selectedPerson.username &&
            isLive(post),
        )
        .sort(newestFirst);
  $('person-meta').textContent = selectedPerson.isPrivate
    ? 'private profile'
    : posts.length + ' ' + (posts.length === 1 ? 'live blurb' : 'live blurbs');
  if (!posts.length)
    target.append(
      element(
        'p',
        'profile-empty',
        locked
          ? selectedPerson.following === 'requested'
            ? 'request sent. their blurbs stay private until they accept.'
            : 'their blurbs are private. send a request to get to know them.'
          : 'a little quiet here. no live blurbs right now.',
      ),
    );
  posts.forEach((post) => {
    const card = element('article', 'blurb-card'),
      open = readButton(post, 'person-post-open');
    open.setAttribute('aria-label', 'open blurb and replies by ' + post.name);
    open.append(element('p', 'prose', post.body));
    open.addEventListener('click', () => openRead(post, open));
    card.append(open, blurbFooter(post));
    target.append(card);
    addBubbleOutline(card);
  });
  if (restoreFocus) $('person-title').focus({ preventScroll: true });
}
function openPerson(person, opener) {
  stopPeopleScroll();
  selectedPerson = person;
  personOpener = opener;
  $('person-title').textContent = person.name;
  $('person-handle').textContent = '@' + person.username;
  $('person-avatar').textContent = Array.from(person.name)[0];
  $('person-status').textContent = '';
  const button = createFollowButton(person);
  button.dataset.discovery = 'true';
  updateFollowButton(button, person);
  $('person-follow').replaceChildren(button);
  renderPersonPosts();
  showLayer($('person-viewer'), personOpener);
  $('person-posts').scrollTop = 0;
  syncOverlays();
  $('person-title').focus({ preventScroll: true });
}
function closePerson() {
  hideLayer($('person-viewer'), personOpener);
  selectedPerson = null;
  syncOverlays();
  if (personOpener?.isConnected) personOpener.focus({ preventScroll: true });
  else $('discover-people-toggle').focus({ preventScroll: true });
  personOpener = null;
}
$('close-person').addEventListener('click', closePerson);
$('person-viewer').addEventListener('click', (event) => {
  if (event.target === $('person-viewer')) closePerson();
});
$('person-viewer').addEventListener('keydown', (event) => {
  if (event.key === 'Escape') {
    event.preventDefault();
    closePerson();
  }
  if (event.key === 'Tab') {
    event.preventDefault();
    const controls = [...$('person-viewer').querySelectorAll('button')].filter(
        (button) => !button.disabled && !button.closest('[hidden],[inert]'),
      ),
      index = controls.indexOf(document.activeElement);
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

export { closePerson, openPerson, renderPersonPosts, selectedPerson };
