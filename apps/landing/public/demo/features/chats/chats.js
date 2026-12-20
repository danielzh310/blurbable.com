import { $, createIcon, element } from '../../shared/dom.js';
import { motionQuery, setView } from '../../shell/navigation.js';
import { createChatComposer } from './chat-composer.js';
import { blurbCharacterLimit } from '../write/composer.js';
import { requireTypedBlurb } from '../../shared/typed-input.js';
import { demoMoment, usedSlots } from '../../data/clock.js';
import { saveBlurb } from '../../data/post-store.js';
import { refresh } from '../../shell/runtime.js';
import { canTag } from '../people/relationships.js';

// Session-only conversations. Event messages belong to their own room.
function createChats({ profile, people, now }) {
  const content = $('chat-content');
  const heading = $('friends-title');
  const mainHeader = heading.parentElement;
  const groups = new Map();
  let selected = null;
  let expiryTimer;
  let nextId = 0;
  let page = null;
  let finishTransition = null;
  let inboxScroll = 0;
  let createChatThread;
  let threadLoadAttempt = 0;

  // The destination becomes interactive immediately. Only the previous page
  // is inert while the two surfaces travel together.
  function showPage(children, direction) {
    finishTransition?.();
    const previous = page;
    const list = previous?.querySelector('.chat-list');
    if (list) inboxScroll = list.scrollTop;
    page = element('div', 'chat-page');
    page.append(...children);
    content.append(page);
    if (!previous || !direction || motionQuery.matches || !page.animate) {
      previous?.remove();
      return;
    }
    previous.inert = true;
    const back = direction === 'back';
    const timing = { duration: 280, easing: 'cubic-bezier(.22,.7,.2,1)' };
    const at = (x) => ({ transform: 'translateX(' + x + '%)' });
    previous.style.zIndex = back ? '1' : '0';
    const exit = previous.animate([at(0), at(back ? 100 : -23)], timing);
    const enter = page.animate([at(back ? -23 : 100), at(0)], timing);
    const finish = () => {
      enter.onfinish = null;
      previous.remove();
      exit.cancel();
      enter.cancel();
      finishTransition = null;
    };
    finishTransition = finish;
    enter.onfinish = finish;
  }
  motionQuery.addEventListener('change', () => {
    if (motionQuery.matches) finishTransition?.();
  });

  const shortDate = (value) =>
    new Date(value)
      .toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
      })
      .toLowerCase();
  const dateInput = (date) =>
    [
      date.getFullYear(),
      String(date.getMonth() + 1).padStart(2, '0'),
      String(date.getDate()).padStart(2, '0'),
    ].join('-');

  // Session data: group and direct chats persist until reload; event rooms expire.
  function room(name, members, parent = null, end = null, days = 0) {
    const close = new Date(end);
    close.setDate(close.getDate() + days);
    const chat = {
      id: ++nextId,
      name,
      members,
      parent,
      kind: parent ? 'event' : members.length === 2 ? 'direct' : 'group',
      end,
      days,
      expires: parent ? close.getTime() : Infinity,
      messages: [],
      readThrough: 0,
      created: now(),
    };
    groups.set(chat.id, chat);
    return chat;
  }
  const group = room('around the table', [profile, ...people.slice(0, 5)]);
  const end = new Date(now());
  end.setDate(end.getDate() + 2);
  end.setHours(23, 59, 59, 999);
  const picnic = room(
    'saturday picnic',
    [profile, people[0], people[1]],
    group,
    end,
    2,
  );
  const books = room('book swap', [profile, people[2], people[4]]);
  const mira = room(people[0].name, [profile, people[0]]);
  function message(chat, author, body, at = now()) {
    chat.messages.push({ author, body, at });
    if (author === profile || selected === chat)
      chat.readThrough = chat.messages.length;
  }
  message(mira, profile, 'do you remember the title?', now() - 60 * 60000);
  message(group, people[0], 'same table next week?', now() - 45 * 60000);
  message(
    mira,
    people[0],
    'found that book you asked about.',
    now() - 20 * 60000,
  );
  message(group, people[1], 'i’ll save us a spot.', now() - 30 * 60000);
  group.readThrough = group.messages.length;
  message(picnic, people[0], 'meet by the big oak?', now() - 12 * 60000);
  message(
    picnic,
    people[1],
    'bringing a blanket and enough peaches for everyone.',
    now() - 5 * 60000,
  );
  message(
    books,
    people[2],
    'bringing the paperback with all the little notes.',
    now() - 80 * 60000,
  );
  books.readThrough = books.messages.length;

  function button(label, action, style = 'chat-action') {
    const item = element('button', style, label);
    item.type = 'button';
    item.addEventListener('click', action);
    return item;
  }
  function prune() {
    for (const chat of groups.values()) {
      if (chat.expires <= now()) {
        groups.delete(chat.id);
        chat.messages.length = 0;
      }
    }
  }
  function schedule() {
    clearTimeout(expiryTimer);
    const next = Math.min(
      ...Array.from(groups.values(), (chat) => chat.expires),
    );
    if (Number.isFinite(next))
      expiryTimer = setTimeout(
        onClock,
        Math.min(2147483647, Math.max(1, next - now())),
      );
  }
  function onClock() {
    const size = groups.size;
    prune();
    if (selected && !groups.has(selected.id)) {
      openInbox();
      $('chat-status').textContent = 'this event chat has ended.';
      if (!$('friends').hidden) heading.focus();
    } else if (page?.querySelector('.chat-list') && size !== groups.size)
      openInbox();
    else if (
      size !== groups.size &&
      selected &&
      page?.querySelector('.chat-thread')
    ) {
      for (const link of page.querySelectorAll('[data-room]')) {
        if (!groups.has(Number(link.dataset.room))) link.remove();
      }
    }
    schedule();
  }
  // Inbox layout: this button contains the avatar, title, timestamp, and preview.
  function row(chat) {
    const latest = chat.messages.at(-1);
    const el = button('', () => openRoom(chat), 'chat-row');
    el.dataset.room = chat.id;
    el.dataset.kind = chat.kind;
    const mark = element('span', 'chat-mark');
    if (chat.kind === 'direct')
      mark.append(element('span', 'chat-initial', chat.name.slice(0, 1)));
    else mark.append(createIcon(chat.parent ? 'calendar-days' : 'users-round'));
    mark.setAttribute('aria-hidden', 'true');
    const info = element('span', 'chat-summary');
    const title = element('span', 'chat-row-title');
    title.append(element('strong', '', chat.name));
    const unread = chat.messages.length - chat.readThrough;
    if (unread) {
      el.classList.add('is-unread');
      const badge = element('span', 'chat-unread-count', String(unread));
      mark.append(badge);
      title.append(
        element(
          'span',
          'sr-only',
          unread + (unread === 1 ? ' unread message' : ' unread messages'),
        ),
      );
    }
    if (latest) {
      const sent = new Date(latest.at);
      const today = sent.toDateString() === new Date(now()).toDateString();
      const stamp = element(
        'time',
        '',
        today
          ? sent.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
          : shortDate(latest.at),
      );
      stamp.dateTime = sent.toISOString();
      stamp.title = 'last message · ' + sent.toLocaleString();
      title.append(stamp);
    }
    const preview =
      latest?.author === profile
        ? 'you: '
        : latest && chat.kind !== 'direct'
          ? latest.author.name + ': '
          : '';
    info.append(
      title,
      element(
        'span',
        'chat-preview',
        latest ? preview + latest.body : 'start a conversation',
      ),
    );
    if (chat.parent)
      info.append(element('span', 'sr-only', 'event in ' + chat.parent.name));
    el.append(mark, info);
    return el;
  }
  function openInbox(direction) {
    prune();
    selected = null;
    const list = element('div', 'chat-list');
    const latest = (chat) => chat.messages.at(-1)?.at ?? chat.created;
    const rooms = [...groups.values()].sort((a, b) => latest(b) - latest(a));
    for (const [kind, label] of [
      ['group', 'groups'],
      ['direct', 'direct messages'],
    ]) {
      const section = element('section', 'chat-section');
      section.append(element('h2', '', label));
      for (const chat of rooms.filter((room) => room.kind === kind)) {
        const family = element('div', 'chat-family');
        family.append(row(chat));
        const events = rooms.filter((room) => room.parent === chat);
        if (events.length) {
          const branches = element('div', 'chat-branches');
          branches.setAttribute('role', 'group');
          branches.setAttribute('aria-label', 'events in ' + chat.name);
          events.forEach((event) => branches.append(row(event)));
          family.append(branches);
        }
        section.append(family);
      }
      list.append(section);
    }
    showPage([mainHeader, list], direction);
    list.scrollTop = inboxScroll;
  }
  function back(label, action) {
    const el = button(label, action, 'chat-back');
    el.prepend(createIcon('chevron-right'));
    return el;
  }
  // Thread layout: header, message log, and composer in reading order.
  async function openRoom(chat, direction = 'forward') {
    prune();
    if (!groups.has(chat.id)) {
      openInbox();
      return;
    }
    selected = chat;
    const header = element('header', 'chat-detail');
    const title = element('h1', '', chat.name);
    title.tabIndex = -1;
    header.append(
      back('chats', () => {
        openInbox('back');
        heading.focus();
      }),
      title,
      element(
        'p',
        '',
        chat.members.map((m) => (m === profile ? 'you' : m.name)).join(', '),
      ),
    );
    if (chat.parent) {
      header.append(
        button(
          'event in ' + chat.parent.name,
          () => openRoom(chat.parent, 'back'),
          'chat-parent',
        ),
        element(
          'small',
          '',
          'event ends ' +
            shortDate(chat.end) +
            ' · chat closes ' +
            shortDate(chat.expires),
        ),
      );
    } else if (chat.kind === 'group') {
      header.append(button('+ event chat', () => eventForm(chat)));
      for (const child of groups.values())
        if (child.parent === chat) header.append(row(child));
    }
    // Load the message renderer on first use. The header and back button work while it loads.
    let pending;
    if (!createChatThread) {
      pending = $('chat-thread-pending').content.firstElementChild.cloneNode(true);
      showPage([header, pending], direction);
      title.focus({ preventScroll: true });
      try {
        const moduleUrl = threadLoadAttempt
          ? './chat-thread.js?retry=' + threadLoadAttempt
          : './chat-thread.js';
        ({ createChatThread } = await import(moduleUrl));
      } catch {
        threadLoadAttempt++;
        if (header.parentElement === page && !$('friends').hidden) {
          pending.replaceChildren(
            element('p', '', 'messages couldn’t load.'),
            button('try again', () => openRoom(chat, null)),
          );
        }
        return;
      }
      // A late response must never reopen a room or mark it read after navigation.
      if (header.parentElement !== page || $('friends').hidden) return;
      if (chat.expires <= now()) {
        onClock();
        return;
      }
    }
    const { thread, appendMessage, appendUnreadBoundary } = createChatThread(profile);
    // Keep the entry boundary visible for this visit. The next visit starts read.
    let boundary;
    chat.messages.forEach((msg, index) => {
      if (index === chat.readThrough) {
        boundary = appendUnreadBoundary();
      }
      appendMessage(msg);
    });
    chat.readThrough = chat.messages.length;
    const form = createChatComposer((body) => {
      onClock();
      if (!groups.has(chat.id)) return false;
      message(chat, profile, body);
      appendMessage(chat.messages.at(-1));
      thread.scrollTop = thread.scrollHeight;
      return true;
    });
    if (pending) {
      pending.replaceWith(thread, form);
    } else {
      showPage([header, thread, form], direction);
      title.focus({ preventScroll: true });
    }
    if (boundary)
      thread.scrollTop =
        boundary.getBoundingClientRect().top -
        thread.getBoundingClientRect().top;
    else thread.scrollTop = thread.scrollHeight;
  }
  function eventForm(parent) {
    const form = element('form', 'chat-event-form');
    const title = element('h1', '', 'new event chat');
    form.append(
      back(parent.name, () => openRoom(parent, 'back')),
      title,
    );
    function field(caption, type) {
      const label = element('label', '', caption);
      const input = element('input');
      input.type = type;
      input.required = true;
      label.append(input);
      form.append(label);
      return input;
    }
    const name = field('event name', 'text');
    name.maxLength = 48;
    const endDate = field('event ends', 'date');
    endDate.min = endDate.value = dateInput(new Date(now()));
    const days = field('keep chat after event (days)', 'number');
    days.min = '0';
    days.max = '30';
    days.value = '2';
    const members = element('fieldset');
    members.append(element('legend', '', 'invite from ' + parent.name));
    const invites = new Map();
    for (const person of parent.members.filter((m) => m !== profile)) {
      const label = element('label');
      const check = element('input');
      check.type = 'checkbox';
      invites.set(person, check);
      label.append(check, person.name);
      members.append(label);
    }
    const error = element('p', 'chat-error');
    error.setAttribute('role', 'status');
    form.append(members, error, element('button', 'primary', 'create chat'));
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      const invited = [...invites]
        .filter(([, check]) => check.checked)
        .map(([person]) => person);
      if (!name.value.trim() || !invited.length) {
        error.textContent = !name.value.trim()
          ? 'give the event a name.'
          : 'choose at least one person.';
        return;
      }
      const end = new Date(endDate.value + 'T23:59:59.999');
      if (end.getTime() <= now()) {
        error.textContent = 'choose today or a later date.';
        return;
      }
      openRoom(
        room(
          name.value.trim(),
          [profile, ...invited],
          parent,
          end,
          days.valueAsNumber,
        ),
      );
      schedule();
    });
    showPage([form], 'forward');
    name.focus();
  }
  // Destination rows open directly. Only group creation selects multiple people.
  function contactRow(name, detail, action, icon) {
    const item = button('', action, 'chat-row contact-row');
    const mark = element('span', 'chat-mark');
    mark.setAttribute('aria-hidden', 'true');
    mark.append(
      icon
        ? createIcon(icon)
        : element('span', 'chat-initial', name.slice(0, 1)),
    );
    const text = element('span', 'chat-summary');
    text.append(
      element('strong', '', name),
      element('small', 'chat-preview', detail),
    );
    item.append(mark, text);
    return item;
  }

  function publicBlurb() {
    const form = element('form', 'chat-event-form public-blurb');
    const title = element('h1', '', 'public blurb');
    const label = element('label', '', 'to everyone');
    const body = element('textarea');
    body.maxLength = blurbCharacterLimit;
    body.required = true;
    body.placeholder = 'what is on your mind?';
    label.append(body);
    const status = element('p', 'chat-error');
    status.setAttribute('role', 'status');
    const post = element('button', 'primary', 'post publicly');
    post.disabled = true;
    function update() {
      const text = body.value.trim().toLowerCase();
      post.disabled = !text || text.length > blurbCharacterLimit;
      status.textContent = '';
    }
    body.addEventListener('input', update);
    requireTypedBlurb(body, status);
    form.append(
      back('new blurb', () => newChat(false, 'back')),
      title,
      label,
      post,
      status,
    );
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      update();
      if (post.disabled) return;
      const moment = demoMoment();
      if (usedSlots.has(moment.slot)) {
        status.textContent = 'you already posted this quarter hour.';
        return;
      }
      saveBlurb(moment, body.value.trim().toLowerCase(), 'public');
      refresh();
      setView('explore');
    });
    showPage([form], 'forward');
    body.focus({ preventScroll: true });
  }

  function newChat(groupMode = false, direction = 'forward') {
    selected = null;
    const picker = element('div', 'contact-picker');
    const title = element('h1', '', groupMode ? 'new group' : 'new blurb');
    title.tabIndex = -1;
    picker.append(
      back(groupMode ? 'new blurb' : 'chats', () => {
        if (groupMode) newChat(false, 'back');
        else {
          openInbox('back');
          $('new-chat').focus();
        }
      }),
      title,
    );
    const search = element('input', 'contact-search');
    search.type = 'search';
    search.placeholder = 'search contacts';
    search.setAttribute('aria-label', 'search contacts by name or username');
    const contacts = people
      .filter(canTag)
      .sort((a, b) => a.name.localeCompare(b.name));
    const chosen = new Set();
    const name = element('input', 'contact-search');
    name.placeholder = 'group name';
    name.maxLength = 48;
    name.setAttribute('aria-label', 'group name');
    const start = button(
      'create group',
      () => {
        if (chosen.size >= 2 && name.value.trim())
          openRoom(room(name.value.trim(), [profile, ...chosen]));
      },
      'primary',
    );
    function updateGroup() {
      start.disabled = chosen.size < 2 || !name.value.trim();
    }
    if (groupMode) {
      picker.append(name);
      name.addEventListener('input', updateGroup);
      updateGroup();
    }
    picker.append(search);
    if (!groupMode) {
      const actions = element('div');
      actions.append(
        contactRow('everyone', 'public blurb', publicBlurb, 'globe'),
        contactRow(
          'new group',
          'start a group chat',
          () => newChat(true),
          'users-round',
        ),
      );
      picker.append(actions);
    }
    const list = element('div');
    const empty = element('p', 'chat-preview', 'no matching contacts');
    const sectionTitle = element(
      'h2',
      '',
      groupMode ? 'choose at least two friends' : 'contacts',
    );
    const rows = contacts.map((person) => {
      const item = contactRow(person.name, '@' + person.username, () => {
        if (groupMode) {
          if (chosen.has(person)) chosen.delete(person);
          else chosen.add(person);
          item.setAttribute('aria-pressed', String(chosen.has(person)));
          updateGroup();
          return;
        }
        const existing = [...groups.values()].find(
          (chat) => chat.kind === 'direct' && chat.members.includes(person),
        );
        openRoom(existing || room(person.name, [profile, person]));
      });
      if (groupMode) item.setAttribute('aria-pressed', 'false');
      list.append(item);
      return { person, item };
    });
    function filter() {
      const query = search.value.trim().toLowerCase().replace(/^@/, '');
      rows.forEach(({ person, item }) => {
        item.hidden = ![person.name, person.username].some((value) =>
          value.toLowerCase().includes(query),
        );
      });
      empty.hidden = rows.some(({ item }) => !item.hidden);
    }
    search.addEventListener('input', filter);
    filter();
    picker.append(sectionTitle, list, empty);
    if (groupMode) picker.append(start);
    showPage([picker], direction);
    title.focus({ preventScroll: true });
  }
  $('new-chat').addEventListener('click', () => newChat());
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) onClock();
  });
  openInbox();
  schedule();
  return { openInbox, onClock };
}

export { createChats };
