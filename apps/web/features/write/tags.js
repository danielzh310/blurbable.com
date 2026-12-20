import { $, element } from '../../shared/dom.js';
import { people } from '../../data/people.js';
import { canTag } from '../people/relationships.js';
import { closeAudience, sending } from './composer.js';
import { motionQuery } from '../../shell/navigation.js';

// Friend tagging
// Only mutual friends can be tagged; choosing a private audience clears the
// tags.
const draftTags = new Set();

function closeTagPicker(restoreFocus = true) {
  if ($('tag-picker').hidden) return;
  $('tag-picker').hidden = true;
  $('tag-toggle').setAttribute('aria-expanded', 'false');
  if (restoreFocus) $('tag-toggle').focus({ preventScroll: true });
}
function renderDraftTags() {
  $('draft-tags').replaceChildren();
  draftTags.forEach((person) => {
    const chip = element('button', '', '@' + person.username);
    chip.type = 'button';
    chip.setAttribute('aria-label', 'remove tag for ' + person.name);
    const remove = element('span', '', '×');
    remove.setAttribute('aria-hidden', 'true');
    chip.append(remove);
    chip.addEventListener('click', () => {
      draftTags.delete(person);
      renderDraftTags();
      renderTagOptions();
      $('tag-toggle').focus({ preventScroll: true });
    });
    $('draft-tags').append(chip);
  });
  $('tag-toggle').textContent = draftTags.size
    ? '@ tagged · ' + draftTags.size
    : '@ tag friends';
}
function renderTagOptions() {
  const query = $('tag-search').value.trim().toLowerCase().replace(/^@/, '');
  const matches = people.filter(
    (person) =>
      canTag(person) &&
      (!query ||
        person.name.includes(query) ||
        person.username.includes(query)),
  );
  $('tag-options').replaceChildren();
  matches.forEach((person) => {
    const button = element('button', 'tag-option'),
      label = element('span');
    button.type = 'button';
    label.append(
      element('strong', '', person.name),
      element('small', '', '@' + person.username),
    );
    const state = element('span', '', draftTags.has(person) ? 'added' : 'add');
    state.setAttribute('aria-hidden', 'true');
    button.setAttribute('aria-pressed', String(draftTags.has(person)));
    button.append(label, state);
    button.addEventListener('click', () => {
      if (!canTag(person) || $('entry-audience').value === 'private' || sending)
        return;
      if (draftTags.has(person)) draftTags.delete(person);
      else draftTags.add(person);
      button.setAttribute('aria-pressed', String(draftTags.has(person)));
      state.textContent = draftTags.has(person) ? 'added' : 'add';
      renderDraftTags();
    });
    $('tag-options').append(button);
  });
  if (!matches.length)
    $('tag-options').append(
      element(
        'p',
        'profile-empty',
        query
          ? 'no friends found.'
          : 'friends who follow you back will appear here.',
      ),
    );
}
$('tag-toggle').addEventListener('click', () => {
  if (sending || $('entry-audience').value === 'private') return;
  if (!$('tag-picker').hidden) {
    closeTagPicker();
    return;
  }
  closeAudience(false);
  draftTags.forEach((person) => {
    if (!canTag(person)) draftTags.delete(person);
  });
  renderDraftTags();
  $('tag-search').value = '';
  renderTagOptions();
  $('tag-picker').hidden = false;
  $('tag-toggle').setAttribute('aria-expanded', 'true');
  $('tag-search').focus({ preventScroll: true });
  const view = $('write'),
    pickerBottom = $('tag-picker').getBoundingClientRect().bottom,
    viewBottom = view.getBoundingClientRect().bottom;
  if (pickerBottom > viewBottom)
    view.scrollTo({
      top: view.scrollTop + pickerBottom - viewBottom + 12,
      behavior: motionQuery.matches ? 'instant' : 'smooth',
    });
});
$('tag-search').addEventListener('input', renderTagOptions);
$('tag-picker').addEventListener('keydown', (event) => {
  if (event.key === 'Escape') {
    event.preventDefault();
    event.stopPropagation();
    closeTagPicker();
  }
  if (event.key === 'Enter' && event.target === $('tag-search'))
    event.preventDefault();
});

export { closeTagPicker, draftTags, renderDraftTags };
