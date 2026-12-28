import { element } from '../../shared/dom.js';
import { avatar, speakerColor } from './chat-identity.js';

const timeFormat = new Intl.DateTimeFormat(undefined, {
  hour: 'numeric',
  minute: '2-digit',
});
const groupInterval = 5 * 60_000;
const timeInterval = 30 * 60_000;

// The avatar and byline belong to a speaker's turn. Each message keeps its own bubble.
export function createChatThread(profile, chat, now) {
  const thread = element('div', 'chat-thread');
  thread.tabIndex = 0;
  thread.setAttribute('role', 'log');
  thread.setAttribute('aria-label', 'messages');
  let previous;
  let stack;
  let hasBoundary = false;

  function appendUnreadBoundary(label) {
    const boundary = element('div', 'chat-unread-boundary', label);
    thread.append(boundary);
    previous = null;
    hasBoundary = true;
    return boundary;
  }

  function appendMessage(message) {
    const { author, at, body } = message;
    const sent = new Date(at);
    const mine = author === profile;
    const dayChanged =
      previous && new Date(previous.at).toDateString() !== sent.toDateString();
    if (
      !hasBoundary &&
      (!previous || dayChanged || at - previous.at >= timeInterval)
    ) {
      const date =
        sent.toDateString() === new Date(now()).toDateString()
          ? 'today'
          : sent.toLocaleDateString('en-US', {
              month: 'short',
              day: 'numeric',
            });
      const label = element(
        'time',
        'chat-timestamp',
        date + ' · ' + timeFormat.format(sent),
      );
      label.dateTime = sent.toISOString();
      thread.append(label);
    }
    hasBoundary = false;
    if (
      previous?.author !== author ||
      at - previous.at >= groupInterval ||
      dayChanged
    ) {
      const turn = element('div', 'chat-turn');
      turn.classList.toggle('mine', mine);
      if (!mine && chat.kind !== 'direct') {
        const byline = element('div', 'chat-byline');
        byline.dataset.color = speakerColor(author);
        byline.append(avatar(author), element('strong', '', author.name));
        turn.append(byline);
      }
      stack = element('div', 'chat-turn-stack');
      turn.append(stack);
      thread.append(turn);
    }
    const bubble = element('div', 'chat-bubble');
    bubble.title = sent.toLocaleString();
    bubble.append(
      element(
        'span',
        'sr-only',
        (mine ? 'you' : author.name) + ', ' + timeFormat.format(sent) + '. ',
      ),
      element('p', '', body),
    );
    stack.append(bubble);
    previous = message;
    return bubble;
  }

  return { thread, appendMessage, appendUnreadBoundary };
}
