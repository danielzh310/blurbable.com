import { move, stagger } from '../../shared/motion.js';
import { cleanLabel, matchesPerson, personQuery } from '../../shared/fields.js';
import { $, createIcon, element, onEscape } from '../../shared/dom.js';
import { motionQuery, setView } from '../../shell/navigation.js';
import { createChatComposer } from './chat-composer.js';
import { groupPortrait } from './chat-identity.js';
import { eventEditor, eventLink, eventSchedule } from './chat-events.js';
import { requireTypedBlurb } from '../../shared/typed-input.js';
import { demoMoment } from '../../data/clock.js';
import {
  blurbCharacterLimit,
  postingWait,
  saveBlurb,
} from '../../data/post-store.js';
import { postingRing } from '../blurbs/posting-ring.js';
import { revealBlurb } from '../blurbs/feedback.js';
import { refresh } from '../../shell/runtime.js';
import { canTag } from '../people/relationships.js';

// Session-only conversations. Event messages belong to their own room.
function createChats({ profile, people, now }) {
  const content = $('chat-content');
  const heading = $('friends-title');
  const mainHeader = heading.parentElement;
  const groups = new Map();
  const tabCount = $('chat-tab-count');
  const chatsTab = tabCount.closest('button');
  const unreadCount = (chat) => chat.messages.length - chat.readThrough;
  const badgeText = (count) => (count > 9 ? '9+' : String(count));
  const unreadLabel = (count) =>
    count + (count === 1 ? ' unread message' : ' unread messages');

  // Count messages across direct, group and event rooms exactly once.
  function updateUnreadBadge() {
    let total = 0;
    for (const chat of groups.values()) total += unreadCount(chat);
    tabCount.hidden = total === 0;
    tabCount.textContent = total ? badgeText(total) : '';
    chatsTab.setAttribute(
      'aria-label',
      total ? 'chats, ' + unreadLabel(total) : 'chats',
    );
  }

  let selected = null;
  let expiryTimer;
  let nextId = 0;
  let page = null;
  let finishTransition = null;
  let inboxScroll = 0;
  let inboxDay;
  let createChatThread;
  let threadLoadAttempt = 0;
  let threadSize;
  let threadLoad;

  // Warm the renderer on intent. Only opening a room may change unread state.
  function loadThread() {
    if (!threadLoad) {
      const moduleUrl = threadLoadAttempt
        ? './chat-thread.js?retry=' + threadLoadAttempt
        : './chat-thread.js';
      threadLoad = import(moduleUrl)
        .then((module) => {
          createChatThread = module.createChatThread;
        })
        .catch((error) => {
          threadLoad = null;
          threadLoadAttempt++;
          throw error;
        });
    }
    return threadLoad;
  }
  function warmThread() {
    if (!threadLoad) loadThread().catch(() => {}); // Retry on open.
  }

  // The destination becomes interactive immediately. Only the previous page
  // is inert while the two surfaces travel together.
  function showPage(children, direction) {
    finishTransition?.();
    threadSize?.disconnect();
    const previous = page;
    const list = previous?.querySelector('.chat-list');
    if (list) inboxScroll = list.scrollTop;
    const phone = content.closest('.phone');
    const fullScreen = children[0].matches(
      '.chat-detail, .event-editor, .event-people',
    );
    // Keep the outgoing inbox aligned when the app bars give way to a chat.
    const enteringChat = fullScreen && !phone.classList.contains('in-chat');
    const oldTop = content.offsetTop;
    phone.classList.toggle('in-chat', fullScreen);
    if (enteringChat && previous) {
      previous.style.top = oldTop - content.offsetTop + 'px';
      previous.style.paddingInline = '18px';
    }
    page = element('div', 'chat-page');
    page.append(...children);
    content.append(page);
    stagger(
      page,
      '.chat-row, .guest-row, .event-editor > label, .event-invite',
    );
    if (!previous || !direction || motionQuery.matches || !page.animate) {
      previous?.remove();
      return;
    }
    previous.inert = true;
    const back = direction === 'back';
    const timing = { duration: back ? 225 : 280, easing: move };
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
  // Session data: group and direct chats persist until reload; event rooms expire.
  function room(
    name,
    members,
    { parent = null, start = null, end = null, days = 0, location = '' } = {},
  ) {
    const close = new Date(end);
    close.setDate(close.getDate() + days);
    const chat = {
      id: ++nextId,
      name,
      members,
      parent,
      kind: parent ? 'event' : members.length === 2 ? 'direct' : 'group',
      start,
      location,
      draft: '',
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
  const start = new Date(now());
  start.setDate(start.getDate() + (6 - start.getDay() || 7));
  start.setHours(12, 30, 0, 0);
  const end = new Date(start);
  end.setHours(15, 0);
  const picnic = room('saturday picnic', [profile, people[0], people[1]], {
    parent: group,
    start,
    end,
    days: 2,
    location: 'willow park, by the pond',
  });
  const books = room('book swap', [profile, people[2], people[4]]);
  const mira = room(people[0].name, [profile, people[0]]);
  function message(chat, author, body, at = now()) {
    chat.messages.push({ author, body, at });
    if (author === profile || selected === chat)
      chat.readThrough = chat.messages.length;
  }
  const minutesAgo = (minutes) => now() - minutes * 60000;
  message(
    mira,
    profile,
    'did you end up taking the long way home?',
    minutesAgo(120),
  );
  message(
    mira,
    people[0],
    'of course. the leaves are finally turning 🍂',
    minutesAgo(112),
  );
  message(mira, people[0], 'just walked past our old bookshop', minutesAgo(62));
  message(mira, profile, 'the one with the orange cat?', minutesAgo(61));
  message(
    mira,
    people[0],
    'yes! he’s still asleep in the window',
    minutesAgo(60),
  );
  message(
    mira,
    profile,
    'do you remember the title of that book we saw?',
    minutesAgo(58),
  );
  message(mira, people[0], 'found that book you asked about.', minutesAgo(20));
  message(group, people[0], 'sunshine on saturday. finally 🌤️', minutesAgo(96));
  message(group, people[0], 'picnic instead of lunch inside?', minutesAgo(95));
  message(
    group,
    profile,
    'yes please. i’ll bring the lemonade',
    minutesAgo(93),
  );
  message(group, people[1], 'i can pick up bread on my way', minutesAgo(91));
  message(
    group,
    people[2],
    'can’t make saturday, but save me a slice of that lemon cake 🍋',
    minutesAgo(89),
  );
  message(
    group,
    people[0],
    'i made a picnic chat for the details',
    minutesAgo(45),
  );
  message(group, people[0], 'same table next week?', minutesAgo(44));
  message(group, profile, 'wouldn’t miss it', minutesAgo(42));
  message(group, people[1], 'i’ll save us a spot.', minutesAgo(30));
  group.readThrough = group.messages.length;
  message(picnic, people[0], 'i’ve got the cake and plates', minutesAgo(43));
  message(picnic, people[0], 'anyone have a picnic blanket?', minutesAgo(42));
  message(picnic, people[1], 'i do!', minutesAgo(42));
  message(picnic, people[1], 'what time are we thinking?', minutesAgo(41));
  message(
    picnic,
    profile,
    'half past twelve? i’ll have the drinks on ice 🧊',
    minutesAgo(39),
  );
  message(picnic, people[0], 'meet by the big oak?', minutesAgo(12));
  message(
    picnic,
    people[1],
    'bringing a blanket and enough peaches for everyone.',
    minutesAgo(5),
  );
  message(books, people[4], 'are we swapping notes too?', minutesAgo(102));
  message(books, profile, 'yes, that’s the best part!', minutesAgo(99));
  message(
    books,
    people[2],
    'bringing the paperback with all the little notes.',
    minutesAgo(80),
  );
  books.readThrough = books.messages.length;
  updateUnreadBadge();

  function button(label, action, style = 'chat-action') {
    const item = element('button', style, label);
    item.type = 'button';
    item.addEventListener('click', action);
    return item;
  }
  function prune() {
    const previousSize = groups.size;
    for (const chat of groups.values()) {
      if (chat.expires <= now()) {
        groups.delete(chat.id);
        chat.messages.length = 0;
      }
    }
    if (previousSize !== groups.size) updateUnreadBadge();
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
    for (const type of ['pointerenter', 'focus', 'pointerdown'])
      el.addEventListener(type, warmThread, { once: true });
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
    const unread = unreadCount(chat);
    if (unread) {
      el.classList.add('is-unread');
      const badge = element('span', 'chat-unread-count', badgeText(unread));
      mark.append(badge);
      title.append(element('span', 'sr-only', unreadLabel(unread)));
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
  // A tab switch doesn't change messages. Keep the existing rows and scroll
  // position, but still expire events and refresh date labels after midnight.
  function showInbox() {
    if (
      page?.querySelector('.chat-list') &&
      inboxDay === new Date(now()).toDateString()
    ) {
      finishTransition?.();
      onClock();
      return;
    }
    openInbox();
  }
  function openInbox(direction) {
    prune();
    selected = null;
    inboxDay = new Date(now()).toDateString();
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
  async function openRoom(chat, direction = 'forward', fromParent = false) {
    prune();
    if (!groups.has(chat.id)) {
      openInbox();
      return;
    }
    selected = chat;
    const header = element('header', 'chat-detail');
    const title = element('h1', '', chat.name);
    title.title = chat.name;
    title.tabIndex = -1;
    const bar = element('div', 'chat-bar');
    const goBack = back('', () => {
      if (chat.parent && fromParent) openRoom(chat.parent, 'back');
      else {
        openInbox('back');
        page
          .querySelector('[data-room="' + chat.id + '"]')
          ?.focus({ preventScroll: true });
      }
    });
    goBack.setAttribute(
      'aria-label',
      'back to ' + (fromParent && chat.parent ? chat.parent.name : 'chats'),
    );
    const identity = element('div', 'chat-identity');
    identity.append(title);
    const others = chat.members.filter((member) => member !== profile);
    bar.append(
      goBack,
      groupPortrait(chat.kind === 'direct' ? others : chat.members),
      identity,
    );
    if (chat.parent) {
      identity.append(
        button(
          'from ' + chat.parent.name,
          () => openRoom(chat.parent, 'back'),
          'chat-parent',
        ),
      );
    } else if (chat.kind === 'group') {
      const names = others.map((person) => person.name).join(', ') + ' & you';
      const members = element('p', '', names);
      members.title = names;
      if (chat.members.length > 4) {
        members.textContent = chat.members.length + ' members';
      }
      identity.append(members);
    }
    if (!chat.parent) {
      const add = button('', () => eventForm(chat), 'chat-add-event');
      add.setAttribute('aria-label', 'new event chat');
      add.title = 'new event chat';
      add.append(createIcon('calendar-plus'));
      bar.append(add);
    }
    header.append(bar);
    if (chat.parent) header.append(eventSchedule(chat));
    else {
      const branches = element('div', 'chat-event-strip');
      branches.addEventListener(
        'wheel',
        (event) => {
          if (Math.abs(event.deltaX) >= Math.abs(event.deltaY) || event.ctrlKey)
            return;
          const limit = branches.scrollWidth - branches.clientWidth;
          if (
            event.deltaY > 0
              ? branches.scrollLeft >= limit - 1
              : branches.scrollLeft <= 0
          )
            return;
          event.preventDefault();
          branches.scrollBy({
            left: Math.sign(event.deltaY) * branches.clientWidth * 0.89,
            behavior: motionQuery.matches ? 'instant' : 'smooth',
          });
        },
        { passive: false },
      );
      for (const child of [...groups.values()]
        .filter((item) => item.parent === chat)
        .sort((a, b) => a.start - b.start)) {
        branches.append(
          eventLink(child, () => openRoom(child, 'forward', true)),
        );
      }
      header.append(branches);
    }
    // Load the message renderer on first use. The header and back button work while it loads.
    let pending;
    if (!createChatThread) {
      pending = $('chat-thread-pending').content.firstElementChild.cloneNode(
        true,
      );
      pending.querySelector('.chat-byline').hidden = chat.kind === 'direct';
      pending.querySelector('.pending-messages').hidden = !chat.messages.length;
      pending.querySelector('.mine').hidden = !chat.messages.some(
        (message) => message.author === profile,
      );
      pending.querySelector('.pending-label').textContent = chat.messages.length
        ? 'opening messages…'
        : 'opening chat…';
      showPage([header, pending], direction);
      title.focus({ preventScroll: true });
      try {
        await loadThread();
      } catch {
        if (header.parentElement === page && !$('friends').hidden) {
          pending.replaceChildren(
            element('p', 'pending-label', 'messages couldn’t load.'),
            button('try again', () => openRoom(chat, null, fromParent)),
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
    const { thread, appendMessage, appendUnreadBoundary } = createChatThread(
      profile,
      chat,
      now,
    );
    if (!chat.messages.length) {
      const people = chat.members
        .filter((member) => member !== profile)
        .map((member) => member.name);
      thread.append(
        element(
          'p',
          'chat-welcome',
          'start a conversation with ' + people.join(', '),
        ),
      );
    }
    // Keep the entry boundary visible for this visit. The next visit starts read.
    let boundary;
    chat.messages.forEach((msg, index) => {
      if (index === chat.readThrough) {
        const unread = unreadCount(chat);
        boundary = appendUnreadBoundary(
          badgeText(unread) + (unread === 1 ? ' new message' : ' new messages'),
        );
      }
      appendMessage(msg);
    });
    chat.readThrough = chat.messages.length;
    updateUnreadBadge();
    const form = createChatComposer(
      (body) => {
        onClock();
        if (!groups.has(chat.id)) return false;
        message(chat, profile, body);
        thread.querySelector('.chat-welcome')?.remove();
        appendMessage(chat.messages.at(-1)).classList.add('just-sent');
        thread.scrollTop = thread.scrollHeight;
        return true;
      },
      chat.draft,
      (value) => {
        chat.draft = value;
      },
    );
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
    // Keep the newest message visible as the phone keyboard opens.
    let lastHeight = thread.clientHeight;
    threadSize = new ResizeObserver(() => {
      const pinned = thread.scrollHeight - thread.scrollTop - lastHeight < 12;
      lastHeight = thread.clientHeight;
      if (pinned) thread.scrollTop = thread.scrollHeight;
    });
    threadSize.observe(thread);
  }
  function eventForm(parent) {
    const form = eventEditor({
      parent,
      profile,
      now,
      back: back('', () => openRoom(parent, 'back')),
      pickPeople(picker, trigger) {
        const scroll = form.scrollTop;
        showPage([picker], 'forward');
        picker.querySelector('h1').focus({ preventScroll: true });
        return () => {
          showPage([form], 'back');
          form.scrollTop = scroll;
          trigger.focus({ preventScroll: true });
        };
      },
      create(name, members, details) {
        const branch = room(name, members, { parent, ...details });
        openRoom(branch, 'forward', true);
        schedule();
      },
    });
    showPage([form], 'forward');
    form.querySelector('h1').focus({ preventScroll: true });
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

  let publicDraft = '';
  function publicBlurb() {
    const form = element('form', 'chat-event-form public-blurb');
    const title = element('h1', '', 'public blurb');
    const label = element('label', '', 'to everyone');
    const body = element('textarea');
    body.maxLength = blurbCharacterLimit;
    body.required = true;
    body.placeholder = 'what is on your mind?';
    body.value = publicDraft;
    label.append(body);
    const status = element('p', 'chat-error');
    status.setAttribute('role', 'status');
    const post = element('button', 'primary', 'post publicly');
    const actions = element('div', 'public-blurb-actions');
    const updateRing = postingRing(actions, update);
    actions.append(post);
    function update() {
      const text = body.value.trim().toLowerCase();
      post.disabled =
        !!postingWait() || !text || text.length > blurbCharacterLimit;
      updateRing();
      status.textContent = '';
    }
    body.addEventListener('input', () => {
      publicDraft = body.value;
      update();
    });
    requireTypedBlurb(body, status);
    function returnToPicker() {
      publicDraft = body.value;
      newChat(false, 'back', 'everyone');
    }
    onEscape(form, returnToPicker);
    form.append(
      back('new blurb', returnToPicker),
      title,
      label,
      actions,
      status,
    );
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      update();
      if (post.disabled) return;
      const moment = demoMoment();
      const origin = body.getBoundingClientRect();
      saveBlurb(moment, body.value.trim().toLowerCase(), 'public');
      publicDraft = '';
      $('explore-search').value = '';
      refresh();
      setView('explore');
      revealBlurb(origin, 'shared publicly');
    });
    showPage([form], 'forward');
    update();
    body.focus({ preventScroll: true });
  }

  function newChat(groupMode = false, direction = 'forward', focus = 'title') {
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
    search.placeholder = 'name or @username';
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
          openRoom(room(cleanLabel(name.value), [profile, ...chosen]));
      },
      'primary',
    );
    const sectionTitle = element('h2', '', 'contacts');
    function updateGroup() {
      sectionTitle.textContent =
        chosen.size < 2
          ? chosen.size
            ? 'choose one more friend'
            : 'choose at least two friends'
          : chosen.size +
            ' selected' +
            (name.value.trim() ? '' : ' · add a group name');
      start.disabled = chosen.size < 2 || !name.value.trim();
    }
    if (groupMode) {
      sectionTitle.setAttribute('role', 'status');
      picker.append(name);
      name.addEventListener('input', updateGroup);
      updateGroup();
    }
    picker.append(search);
    let focusTarget = title;
    if (!groupMode) {
      const actions = element('div');
      const everyone = contactRow(
        'everyone',
        'public blurb',
        publicBlurb,
        'globe',
      );
      if (focus === 'everyone') focusTarget = everyone;
      actions.append(
        everyone,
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
    empty.setAttribute('role', 'status');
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
      const query = personQuery(search.value);
      rows.forEach(({ person, item }) => {
        item.hidden = !matchesPerson(person, query);
      });
      empty.hidden = rows.some(({ item }) => !item.hidden);
    }
    search.addEventListener('input', filter);
    filter();
    picker.append(sectionTitle, list, empty);
    if (groupMode) picker.append(start);
    showPage([picker], direction);
    focusTarget.focus({ preventScroll: true });
  }
  $('new-chat').addEventListener('click', () => newChat());
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) onClock();
  });
  schedule();
  return { showInbox, onClock };
}

export { createChats };
