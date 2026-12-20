import { createIcon, element } from '../../shared/dom.js';

// Owns the message field, send button, and keyboard focus. The room owns delivery.
function createChatComposer(sendMessage) {
  const form = element('form', 'chat-compose');
  const input = element('input');
  input.setAttribute('aria-label', 'message');
  input.placeholder = 'message…';
  input.maxLength = 140;
  input.required = true;
  const send = element('button', 'chat-send');
  send.type = 'submit';
  send.setAttribute('aria-label', 'send message');
  send.append(createIcon('arrow-up'));
  send.disabled = true;
  // Keep the field and keyboard in place through the click that submits it.
  send.addEventListener('mousedown', (event) => {
    if (document.activeElement === input) event.preventDefault();
  });
  input.addEventListener('input', () => {
    send.disabled = !input.value.trim();
  });
  form.append(input, send);
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const body = input.value.trim();
    if (!body || !sendMessage(body)) return;
    input.value = '';
    send.disabled = true;
    input.focus();
  });
  return form;
}

export { createChatComposer };
