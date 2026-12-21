import { createIcon, element } from '../../shared/dom.js';
import { avatar } from './chat-identity.js';

function action(style, label, onClick) {
  const button = element('button', style, label);
  button.type = 'button';
  button.addEventListener('click', onClick);
  return button;
}

// Only the parent conversation can supply guests. Keep edits provisional until done.
export function eventGuests(parent, profile, pickPeople, onChange) {
  const contacts = parent.members.filter((member) => member !== profile);
  let invited = [];
  const trigger = action('event-invite', '', open);
  function summary() {
    const names = invited.map((person) => person.name).join(', ');
    const icon = createIcon('user-round-plus');
    const faces = element('span', 'guest-faces');
    invited.slice(0, 3).forEach((person) => faces.append(avatar(person)));
    trigger.replaceChildren(
      names ? faces : icon,
      element('span', 'guest-label', names || 'add people'),
      createIcon('chevron-right'),
    );
    trigger.setAttribute(
      'aria-label',
      names ? 'edit guests, ' + names : 'add people',
    );
  }

  function open() {
    const draft = new Set(invited);
    const picker = element('section', 'event-people');
    const bar = element('div', 'guest-bar');
    const title = element('h1', '', 'add people');
    title.tabIndex = -1;
    const cancel = action('guest-cancel', 'cancel', () => close());
    const done = action('guest-done', 'done', () => {
      invited = [...draft];
      summary();
      onChange();
      close();
    });
    bar.append(cancel, title, done);

    const field = element('div', 'guest-field');
    const chips = element('div', 'guest-chips');
    const search = element('input');
    search.type = 'search';
    search.placeholder = 'search by name';
    search.setAttribute('aria-label', 'search group members');
    field.append(element('span', '', 'to'), chips, search);
    const caption = element('h2', '', 'from ' + parent.name);
    const list = element('div', 'guest-list');
    const empty = element('p', 'guest-empty', 'no matching names');
    empty.setAttribute('role', 'status');
    picker.append(bar, field, caption, list);

    const rows = contacts.map((person) => {
      const row = action('guest-row', '', () => {
        if (draft.has(person)) draft.delete(person);
        else draft.add(person);
        update();
      });
      const mark = element('span', 'guest-mark');
      mark.append(avatar(person), createIcon('check'));
      const name = element('span', 'guest-label', person.name);
      if (person.username && person.username !== person.name)
        name.append(element('small', '', '@' + person.username));
      row.append(mark, name);
      list.append(row);
      return { row, person };
    });
    list.append(empty);

    function update() {
      chips.replaceChildren();
      for (const person of draft) {
        const chip = action('guest-chip', '', () => {
          draft.delete(person);
          update();
          rows.find((entry) => entry.person === person).row.focus();
        });
        chip.setAttribute('aria-label', 'remove ' + person.name);
        chip.append(
          avatar(person),
          element('span', 'guest-label', person.name),
          createIcon('x'),
        );
        chips.append(chip);
      }
      chips.hidden = !draft.size;
      for (const { row, person } of rows)
        row.setAttribute('aria-pressed', String(draft.has(person)));
      search.placeholder = draft.size ? 'anyone else?' : 'search by name';
      search.value = '';
      filter();
      field.scrollTop = field.scrollHeight;
    }
    function filter() {
      const query = search.value.trim().toLowerCase().replace(/^@/, '');
      for (const { row, person } of rows) {
        row.hidden = ![person.name, person.username].some((value) =>
          value?.toLowerCase().includes(query),
        );
      }
      empty.hidden = rows.some(({ row }) => !row.hidden);
    }
    search.addEventListener('input', filter);
    picker.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && !search.value) close();
    });
    const close = pickPeople(picker, trigger);
    update();
  }
  summary();
  return { trigger, selected: () => invited };
}
