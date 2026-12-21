import { createIcon, element } from '../../shared/dom.js';

// Owns the message field, send button, and keyboard focus. The room owns delivery.
function createChatComposer(sendMessage, draft = '', onDraft = () => {}) {
  const form = element('form', 'chat-compose');
  const field = element('div', 'chat-input');
  const input = element('input');
  input.setAttribute('aria-label', 'message');
  input.placeholder = 'message';
  input.value = draft;
  input.autocomplete = 'off';
  input.enterKeyHint = 'send';
  input.maxLength = 140;
  input.required = true;
  const send = element('button', 'chat-send');
  send.type = 'submit';
  send.setAttribute('aria-label', 'send message');
  send.append(createIcon('arrow-up'));
  send.disabled = !draft.trim();
  // Keep the field and keyboard in place through the click that submits it.
  send.addEventListener('mousedown', (event) => {
    if (document.activeElement === input) event.preventDefault();
  });
  input.addEventListener('input', () => {
    send.disabled = !input.value.trim();
    onDraft(input.value);
  });
  const smile = element('button', 'chat-smile');
  smile.type = 'button';
  smile.setAttribute('aria-label', 'add emoji');
  smile.setAttribute('aria-expanded', 'false');
  smile.append(createIcon('smile'));
  const picker = element('div', 'chat-emoji');
  function showPicker(open) {
    picker.hidden = !open;
    smile.setAttribute('aria-expanded', String(open));
  }
  showPicker(false);
  smile.addEventListener('click', () => showPicker(picker.hidden));
  for (const emoji of ['❤️', '😂', '🥹', '🙌', '👍', '✨']) {
    const key = element('button', '', emoji);
    key.type = 'button';
    key.addEventListener('click', () => {
      if (
        input.value.length -
          (input.selectionEnd - input.selectionStart) +
          emoji.length <=
        input.maxLength
      ) {
        input.setRangeText(
          emoji,
          input.selectionStart,
          input.selectionEnd,
          'end',
        );
        input.dispatchEvent(new Event('input', { bubbles: true }));
      }
      showPicker(false);
      input.focus();
    });
    picker.append(key);
  }
  form.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !picker.hidden) {
      showPicker(false);
      smile.focus();
    }
  });
  form.addEventListener('focusout', (event) => {
    if (!form.contains(event.relatedTarget)) showPicker(false);
  });
  input.addEventListener('focus', () => showPicker(false));
  field.append(input, smile, picker);
  form.append(field, send);
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const body = input.value.trim();
    if (!body || !sendMessage(body)) return;
    input.value = '';
    onDraft('');
    showPicker(false);
    send.disabled = true;
    input.focus();
  });
  return form;
}

export { createChatComposer };
