import { element } from './dom.js';

// Normalize labels and contact searches, never the contents of a message.
export const cleanLabel = (value) => value.trim().replace(/\s+/g, ' ');
export const personQuery = (value) =>
  cleanLabel(value.normalize('NFKC'))
    .replace(/^@+\s*/, '')
    .toLowerCase();

export function matchesPerson(person, query) {
  return (
    !query ||
    [person.name, person.username].some(
      (value) => value && personQuery(value).includes(query),
    )
  );
}

// Wait until the user leaves a field. Once an issue is visible, clear it
// as soon as the field is corrected. Keep messages outside wrapped labels.
export function fieldCheck(control, id, check) {
  const hint = element('p', 'field-feedback');
  hint.id = id;
  hint.setAttribute('role', 'status');
  (control.closest('label') || control).after(hint);
  control.setAttribute('aria-describedby', id);
  function validate() {
    const message = check();
    if (message !== hint.textContent) hint.textContent = message;
    if (message) control.setAttribute('aria-invalid', 'true');
    else control.removeAttribute('aria-invalid');
    return !message;
  }
  function recheck() {
    if (hint.textContent) validate();
  }
  if (control.matches('input, textarea')) {
    control.addEventListener('blur', (event) => {
      if (!event.relatedTarget?.closest('button')) validate();
    });
    control.addEventListener('input', recheck);
  }
  return { control, validate, recheck };
}

export function validateFields(...fields) {
  const [first] = fields.filter((field) => !field.validate());
  first?.control.focus();
  return !first;
}
