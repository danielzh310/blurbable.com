import { element } from '../../shared/dom.js';

const timeFormat = new Intl.DateTimeFormat(undefined, {
  hour: 'numeric',
  minute: '2-digit',
});
const groupInterval = 5 * 60_000;

// The avatar and byline belong to a speaker's turn. Each message keeps its own bubble.
export function createChatThread(profile) {
  const thread = element('div', 'chat-thread');
  thread.setAttribute('role', 'log');
  thread.setAttribute('aria-label', 'messages');
  let previous;
  let stack;

  function appendUnreadBoundary() {
    const boundary = element('div', 'chat-unread-boundary', 'new messages');
    thread.append(boundary);
    previous = null;
    return boundary;
  }

  function appendMessage(message) {
    const { author, at, body } = message;
    const sent = new Date(at);
    if (
      previous?.author !== author ||
      at - previous.at >= groupInterval ||
      new Date(previous.at).toDateString() !== sent.toDateString()
    ) {
      const turn = element('div', 'chat-turn');
      turn.classList.toggle('mine', author === profile);
      const avatar = element('span', 'chat-turn-avatar', Array.from(author.name.trim())[0]);
      avatar.setAttribute('aria-hidden', 'true');
      const byline = element('div', 'chat-byline');
      const time = element('time', '', timeFormat.format(sent));
      time.dateTime = sent.toISOString();
      time.title = sent.toLocaleString();
      byline.append(element('strong', '', author.name), time);
      stack = element('div', 'chat-turn-stack');
      stack.append(byline);
      turn.append(avatar, stack);
      thread.append(turn);
    }
    const bubble = element('div', 'chat-bubble');
    bubble.append(element('p', '', body));
    stack.append(bubble);
    previous = message;
  }

  return { thread, appendMessage, appendUnreadBoundary };
}
