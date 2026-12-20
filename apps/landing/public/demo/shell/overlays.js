import { hideLikesPreview } from '../features/reactions/reactions.js';
import { $ } from '../shared/dom.js';

function syncOverlays() {
  hideLikesPreview();
  const photoOpen = !$('photo-viewer').hidden,
    readOpen = !$('read-viewer').hidden,
    peopleOpen = !$('people-viewer').hidden,
    likesOpen = !$('likes-viewer').hidden,
    personOpen = !$('person-viewer').hidden;
  document
    .querySelectorAll('.topbar,main,.bottom-nav,.notes')
    .forEach(
      (el) =>
        (el.inert =
          photoOpen || readOpen || peopleOpen || likesOpen || personOpen),
    );
  $('read-viewer').inert = photoOpen || peopleOpen || likesOpen;
  $('people-viewer').inert = photoOpen || readOpen || likesOpen;
  $('photo-viewer').inert = likesOpen;
  $('person-viewer').inert = photoOpen || readOpen || peopleOpen || likesOpen;
}

export { syncOverlays };
