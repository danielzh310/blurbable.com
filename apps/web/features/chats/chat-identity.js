import { element } from '../../shared/dom.js';

// One color per person across the group mosaic, sender labels and invite picker.
export function speakerColor(person) {
  const key = person.username || person.name;
  const index = Array.from(key).reduce(
    (sum, letter) => sum + letter.codePointAt(0),
    0,
  );
  return ['apricot', 'iris', 'mint', 'rose', 'sky', 'honey'][index % 6];
}

export function avatar(person) {
  const initial = Array.from(person.name.trim())[0];
  const circle = element('span', 'chat-turn-avatar', initial);
  circle.dataset.color = speakerColor(person);
  circle.setAttribute('aria-hidden', 'true');
  return circle;
}

export function groupPortrait(members) {
  const group = element('span', 'chat-portrait');
  group.dataset.size = Math.min(members.length, 4);
  members.slice(0, 4).forEach((person) => group.append(avatar(person)));
  return group;
}
