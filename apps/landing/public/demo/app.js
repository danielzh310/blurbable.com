/* Generated from apps/web by npm run demo:sync. Edit the source, not this copy. */
/* Blurbable © 2025–2026 Daniel Zhu. Subject to the repository LICENSE. */

/**
 * @fileoverview Interactive prototype behavior, loaded after the HTML body.
 *
 * File map:
 * - index.html: view containers, forms, navigation, and modal markup.
 * - styles.css: theme tokens, layout, component styles, and responsive rules.
 * - theme.js: pre-paint theme selection; exposes applyTheme/preferredTheme here.
 *
 * Sections below follow initialization order. Keep the final refresh() at the
 * end: renderers share the in-memory state defined throughout this file.
 * HTML ids connect controls to handlers; .phone data-view selects header styles.
 * No account, post, reply, or relationship data is sent to a server.
 */

// DOM helpers and phone viewport
// Updates --app-height and data-keyboard for safe areas and keyboard layout.
const $ = (id) => document.getElementById(id);
// The selected Lucide icons are generated from the pinned package into icons.js.
const createIcon = window.blurbableIcons.create;
const mobileViewport = matchMedia(
  '(max-width:1024px) and (hover:none) and (pointer:coarse)',
);
let viewportBaseline = 0,
  viewportWidth = 0,
  viewportFrame = 0;
function fitPhoneViewport() {
  const phone = document.querySelector('.phone'),
    viewport = window.visualViewport;
  if (!mobileViewport.matches) {
    phone.style.removeProperty('--app-height');
    delete phone.dataset.keyboard;
    return;
  }
  // Preserve native pinch zoom instead of relaying out the app while zooming.
  if (viewport && Math.abs(viewport.scale - 1) > 0.02) return;
  const height = viewport?.height || window.innerHeight,
    width = window.innerWidth;
  if (Math.abs(width - viewportWidth) > 80) viewportBaseline = height;
  viewportWidth = width;
  viewportBaseline = Math.max(viewportBaseline, height);
  const typing = document.activeElement?.matches(
    'textarea,input:not([type=hidden]):not([type=file])',
  );
  phone.style.setProperty('--app-height', height + 'px');
  phone.dataset.keyboard = String(typing && viewportBaseline - height > 120);
}
function queueViewportFit() {
  cancelAnimationFrame(viewportFrame);
  viewportFrame = requestAnimationFrame(fitPhoneViewport);
}
window.visualViewport?.addEventListener('resize', queueViewportFit);
window.addEventListener('resize', queueViewportFit);
document.addEventListener('focusin', queueViewportFit);
document.addEventListener('focusout', queueViewportFit);
mobileViewport.addEventListener('change', queueViewportFit);
fitPhoneViewport();
applyTheme();
$('reset-local-demo').addEventListener('click', () => {
  try {
    localStorage.removeItem('blurbable-theme');
  } catch {}
  window.location.reload();
});
$('theme-toggle').addEventListener('click', () => {
  preferredTheme =
    document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
  try {
    localStorage.setItem('blurbable-theme', preferredTheme);
  } catch {}
  applyTheme();
});

// Demo clock and posting windows
// Advances from a fixed sample date. Quarter-hour posts and hourly photos use
// separate limits.
const demoDate = '2026-10-08';
const dateLabel = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  year: 'numeric',
});
const newestFirst = (a, b) => postedAt(b) - postedAt(a);
const quarterHourMs = 15 * 60 * 1000,
  hourMs = 60 * 60 * 1000,
  dayMs = 24 * hourMs;
const demoStartedAt = Date.now(),
  demoEpoch = new Date(demoDate + 'T16:04:00').getTime();
let demoOffsetMs = 0,
  slotTimer;
const usedSlots = new Set(),
  usedPhotoHours = new Set();
function demoMoment() {
  const date = new Date(demoEpoch + Date.now() - demoStartedAt + demoOffsetMs);
  return { date, slot: Math.floor(date.getTime() / quarterHourMs) };
}
function scheduleNextSlot() {
  clearTimeout(slotTimer);
  const remaining =
    quarterHourMs - (demoMoment().date.getTime() % quarterHourMs);
  slotTimer = setTimeout(() => {
    updateComposer();
    updateFeedStatus();
    expireFeed();
    scheduleNextSlot();
  }, remaining + 20);
}

// Sample posts and profile data
// In-memory fixtures only. Private posts stay out of friends and explore feeds.
const ownPosts = [
  {
    hour: 12,
    minute: 6,
    name: 'Jamie',
    isOwn: true,
    audience: 'friends',
    body: 'Walked home without headphones. There is a very loud bird on my street that apparently has a lot to say.',
  },
  {
    hour: 11,
    minute: 8,
    name: 'Jamie',
    isOwn: true,
    audience: 'private',
    body: 'Needed a quiet day. Leaving this one here for myself.',
  },
  {
    date: '2026-10-06',
    hour: 18,
    minute: 12,
    name: 'Jamie',
    isOwn: true,
    audience: 'friends',
    pinned: true,
    body: 'a reminder to take the long way sometimes. keeping this one.',
    photo: 'assets/demo-forest.jpg',
    photoAlt: 'sunlight falling through a green forest',
  },
  {
    date: '2026-10-07',
    hour: 9,
    minute: 15,
    name: 'Jamie',
    isOwn: true,
    audience: 'friends',
    body: 'found a little place that makes the best toast. that was the whole morning.',
  },
  {
    date: '2026-10-06',
    hour: 10,
    minute: 30,
    name: 'Jamie',
    isOwn: true,
    audience: 'private',
    body: 'a thought i wanted to keep for myself. some days that is enough.',
  },
];
const friendsPosts = [
  {
    hour: 16,
    minute: 2,
    name: 'Mira',
    body: 'Finished my book on the bus and missed my stop. Honestly, a pretty good review.',
  },
  // Local demo image from Unsplash: photo-1441974231531-c6227db76b6e (https://unsplash.com/license).
  {
    hour: 16,
    minute: 4,
    name: 'Alex',
    body: 'took the long way home. worth it.',
    photo: 'assets/demo-forest.jpg',
    photoAlt: 'sunlight falling through a green forest',
  },
  {
    hour: 16,
    minute: 3,
    name: 'Nina',
    body: 'The light in the kitchen is doing that thing again. Everything looks like it belongs in a film.',
  },
  {
    hour: 15,
    minute: 1,
    name: 'Theo',
    body: 'Went out for bread. Came back with bread, flowers, and a very strong opinion about the weather.',
  },
  {
    hour: 15,
    minute: 3,
    name: 'Rowan',
    body: 'Keeping a little room for a slower weekend.',
  },
  {
    hour: 15,
    minute: 7,
    name: 'Maya',
    body: 'someone in the library just whispered “yes” to themselves. whatever happened, happy for them.',
  },
  {
    hour: 14,
    minute: 2,
    name: 'Sam',
    body: 'Made the same lunch three days in a row. I prefer to think of it as a residency.',
  },
  {
    hour: 14,
    minute: 5,
    name: 'Alex',
    body: 'Finally fixed the drawer that never closed properly. It took four minutes. I have been annoyed by it since February.',
  },
  {
    hour: 13,
    minute: 1,
    name: 'Jules',
    body: 'A friend sent me a song with no explanation and somehow that was the whole conversation.',
  },
  {
    hour: 13,
    minute: 6,
    name: 'Mira',
    body: 'There is a dog asleep outside the bakery and everyone is stepping around it like it owns the place.',
  },
  {
    hour: 12,
    minute: 3,
    name: 'Nina',
    body: 'Lunch outside. Phone face down. Ten pretty good minutes.',
  },
  {
    hour: 11,
    minute: 4,
    name: 'Eli',
    body: 'I like the version of this city you get before all the shops open.',
  },
  {
    hour: 10,
    minute: 8,
    name: 'Rowan',
    body: 'Found a receipt in an old book. Two coffees, one slice of cake, a place that is not there anymore.\n\nKept the receipt.',
  },
  {
    hour: 9,
    minute: 2,
    name: 'Theo',
    body: 'First sweater morning of the year. Officially my favourite weather.',
  },
  {
    date: '2026-10-07',
    hour: 21,
    minute: 5,
    name: 'Maya',
    body: 'We meant to leave at nine and ended up talking on the doorstep for another hour. Best part of the evening.',
  },
];

// A local tagged-photo example for the journal's tagged tab.
// Separate public examples; friends-only and private posts never enter
// discovery.
const publicPosts = [
  {
    hour: 16,
    minute: 1,
    name: 'leah',
    username: 'leah.r',
    audience: 'public',
    body: 'the person ahead of me paid for my coffee. spent the walk home deciding who gets the next one.',
  },
  {
    hour: 15,
    minute: 48,
    name: 'noah',
    username: 'noah.outside',
    audience: 'public',
    body: 'went out for five minutes of air. came back an hour later with a leaf in my pocket.',
    photo: 'assets/demo-forest.jpg',
    photoAlt: 'sunlight falling through a green forest',
  },
  {
    hour: 15,
    minute: 22,
    name: 'imani',
    username: 'imani.m',
    audience: 'public',
    body: 'my dad still signs his texts. love, dad. every single time.',
  },
  {
    hour: 14,
    minute: 56,
    name: 'luca',
    username: 'luca.cooks',
    audience: 'public',
    body: 'made enough pasta for six people. there are two of us. a problem for tomorrow, thankfully.',
  },
];
[
  [
    'ada',
    'ada.draws',
    'drew the same tree three times. somehow three completely different trees.',
  ],
  [
    'elliot',
    'elliot.b',
    'the laundromat has a tiny bookshelf now. stayed after my clothes were dry.',
  ],
  [
    'remy',
    'remy.at.home',
    "today's achievement: a fitted sheet folded into something that fits in a cupboard.",
  ],
  [
    'sana',
    'sana.walks',
    'a stranger told me the name of the flower i keep walking past. feels like we have been introduced.',
  ],
  [
    'jude',
    'jude.fm',
    'found a song i used to play on repeat at sixteen. knew every word. forgot every feeling until now.',
  ],
  ['cleo', 'cleo.grows', 'one new leaf. i am taking full credit.'],
  [
    'finn',
    'finn.by.bike',
    'the long route has a better bakery. this is now the short route.',
  ],
  [
    'mari',
    'mari.makes',
    'fixed a hole in my favourite jumper with a colour that does not match. like it more now.',
  ],
  [
    'oscar',
    'oscar.reads',
    "a book so good i keep checking how many pages are left because i don't want it to end.",
  ],
  [
    'bea',
    'bea.days',
    'someone was practising piano with their window open. sat on the steps for a bit.',
  ],
  [
    'kai',
    'kai.in.kitchen',
    'tried a recipe without measuring anything. unfortunately it was great and i can never make it again.',
  ],
  [
    'esme',
    'esme.notes',
    'the best part of today happened between the things i had planned.',
  ],
  [
    'ari',
    'ari.on.film',
    'took a photo of the empty table after everyone left. cups everywhere. a very good afternoon.',
  ],
  [
    'nell',
    'nell.letters',
    'posted an actual letter. had to remember where the postbox was.',
  ],
  [
    'rory',
    'rory.runs',
    'ran slowly enough to notice the ducks. personal best for ducks noticed.',
  ],
  [
    'hana',
    'hana.home',
    'the first quiet morning after having people stay. lovely. also a little too quiet.',
  ],
  [
    'kit',
    'kit.collects',
    'pockets: one receipt, two pebbles, a very important screw of unknown origin.',
  ],
  [
    'alma',
    'alma.c',
    'mum called to ask how to send a photo. the photo was of her lunch. worth the technical support.',
  ],
  [
    'leo',
    'leo.after.work',
    'missed the train. caught the sunset. calling it even.',
  ],
  [
    'eden',
    'eden.plants',
    'the basil is alive. please respect our privacy at this delicate time.',
  ],
  [
    'tess',
    'tess.mornings',
    'woke up before my alarm and just lay there listening to the rain.',
  ],
  [
    'milo',
    'milo.sundays',
    'our neighbour brought back the bowl with more food in it. i think this is how friendships start.',
  ],
  [
    'ines',
    'ines.sketches',
    'a small drawing on the back of a receipt. sometimes that is enough making for one day.',
  ],
  [
    'sol',
    'sol.after.rain',
    'everything smells like wet pavement and someone making toast.',
  ],
  [
    'wren',
    'wren.words',
    'the group chat is planning a picnic with the seriousness of a moon landing.',
  ],
  [
    'dara',
    'dara.slowly',
    'finally used the nice notebook. first page is a shopping list. it survived.',
  ],
  [
    'nico',
    'nico.moves',
    'rearranged the room and now the afternoon light lands on my chair.',
  ],
  [
    'lena',
    'lena.lately',
    'walked a friend halfway home. they walked me halfway back. neither of us had much to do.',
  ],
].forEach(([name, username, body], index) => {
  const minutes = 14 * 60 + 45 - index * 7;
  publicPosts.push({
    name,
    username,
    body,
    audience: 'public',
    hour: Math.floor(minutes / 60),
    minute: minutes % 60,
  });
});
const publicTopics = {
  leah: ['coffee', 'kindness'],
  noah: ['walks', 'outdoors'],
  imani: ['family'],
  luca: ['cooking'],
  ada: ['drawing', 'nature'],
  elliot: ['books', 'littlefinds'],
  remy: ['home'],
  sana: ['flowers', 'walks'],
  jude: ['music', 'memories'],
  cleo: ['plants'],
  finn: ['cycling', 'food'],
  mari: ['making', 'clothes'],
  oscar: ['books'],
  bea: ['music'],
  kai: ['cooking'],
  esme: ['everyday'],
  ari: ['photography', 'friends'],
  nell: ['letters'],
  rory: ['running', 'outdoors'],
  hana: ['home', 'friends'],
  kit: ['littlefinds'],
  alma: ['family'],
  leo: ['sunsets'],
  eden: ['plants'],
  tess: ['rain', 'mornings'],
  milo: ['food', 'community'],
  ines: ['drawing'],
  sol: ['rain', 'everyday'],
  wren: ['friends', 'picnics'],
  dara: ['journaling'],
  nico: ['home'],
  lena: ['friendship', 'walks'],
};
publicPosts.forEach((post, index) => {
  post.viewCount =
    [128, 94, 216, 57, 83, 142, 36, 71][index % 8] + Math.floor(index / 8) * 13;
  post.topics = publicTopics[post.name] || [];
});
const profile = {
  name: 'jamie',
  username: 'jamie',
  bio: 'usually reading something. sometimes finishing it.',
  friends: new Set(friendsPosts.map((post) => post.name)).size,
};
friendsPosts.find((post) => post.photo).tags = [profile];
const reservedUsernames = new Set(
  [...friendsPosts, ...publicPosts].map((post) =>
    (post.username || post.name).toLowerCase(),
  ),
);

// Local examples make the activity panel and request actions available to try.
// Activity and relationship fixtures
// Shares person/post objects across requests, profiles, likes, and replies.
const activityLikes = [
  { name: 'mira', post: ownPosts[0], kind: 'blurb', seen: false },
  { name: 'alex', post: ownPosts[2], kind: 'photo', seen: false },
];
const people = [
  ...new Map(
    friendsPosts.map((post) => [post.name.toLowerCase(), post]),
  ).values(),
].map((post, index) => ({
  name: post.name.toLowerCase(),
  username: (post.username || post.name).toLowerCase(),
  isPrivate: index % 3 === 0,
  followsYou: index !== 3 && index !== 5,
  following: index === 7 ? 'none' : 'following',
}));
const friendRequests = [
  {
    name: 'olive',
    username: 'olive.day',
    isPrivate: false,
    followsYou: false,
    following: 'none',
    status: 'pending',
  },
  {
    name: 'ben',
    username: 'benji',
    isPrivate: true,
    followsYou: false,
    following: 'none',
    status: 'pending',
  },
];
people.push(...friendRequests);
let replyId = 0;
// Sample conversations for the local expanded-blurb preview.
const sampleReplies = [
  [
    'this happened to me once and i still think about it.',
    'tiny kindness has a long shelf life.',
    'already plotting tomorrow’s coffee run.',
  ],
  [
    'the leaf is the receipt for a good walk.',
    'five minutes is how every good walk starts.',
    'keeping it in my favourite book.',
  ],
  [
    'mine adds a full stop after his name too.',
    'please never let him stop doing this.',
    'he has a signature and he is sticking to it.',
  ],
  [
    'tomorrow you is going to be very grateful.',
    'cold pasta out of the fridge is a separate meal.',
    'breakfast has officially been sorted.',
  ],
];
publicPosts.slice(0, 4).forEach((post, index) => {
  const words = sampleReplies[index],
    first = {
      id: ++replyId,
      author: people[0],
      body: words[0],
      createdAt: demoEpoch - 90000,
      parentId: null,
    };
  post.replies = [
    first,
    {
      id: ++replyId,
      author: people[2],
      body: words[1],
      createdAt: demoEpoch - 60000,
      parentId: null,
    },
    {
      id: ++replyId,
      author: { name: post.name, username: post.username },
      body: words[2],
      createdAt: demoEpoch - 30000,
      parentId: first.id,
      replyTo: people[0],
    },
  ];
});
const alexPost = friendsPosts.find((post) => post.photo),
  alex = people.find((person) => person.name === 'alex');
const walkingReply = {
  id: ++replyId,
  author: people[0],
  body: 'the long way always has the better trees.',
  createdAt: demoEpoch,
  parentId: null,
};
const walkingAnswer = {
  id: ++replyId,
  author: alex,
  body: 'and absolutely no signal. perfect.',
  createdAt: demoEpoch,
  parentId: walkingReply.id,
  replyTo: people[0],
};
alexPost.replies = [
  walkingReply,
  walkingAnswer,
  {
    id: ++replyId,
    author: people[2],
    body: 'okay, coming along next time.',
    createdAt: demoEpoch,
    parentId: walkingAnswer.id,
    replyTo: alex,
  },
  {
    id: ++replyId,
    author: people[4],
    body: 'this looks like a good place to do nothing.',
    createdAt: demoEpoch,
    parentId: null,
  },
];
activityLikes
  .filter((item) => item.kind === 'blurb')
  .forEach((item) => {
    item.post.likers = [people.find((person) => person.name === item.name)];
  });
friendsPosts.forEach((post, index) => {
  post.likers = people
    .filter((person) => person.name !== post.name.toLowerCase())
    .slice(0, 2 + (index % 4));
});
const suggestedPeople = publicPosts.slice(0, 4).map((post) => ({
  name: post.name,
  username: post.username,
  isPrivate: false,
  followsYou: false,
  following: 'none',
}));
people.push(...suggestedPeople);
suggestedPeople.push(friendRequests.find((person) => person.isPrivate));
friendRequests.forEach((person) => reservedUsernames.add(person.username));

// Post identity and expiration
// Live feeds expire after 24 hours; the private journal retains your own posts.
let activityReturnView = 'friends';
const identity = (post) =>
  post.isOwn
    ? profile
    : {
        name: post.name.toLowerCase(),
        username: post.username || post.name.toLowerCase(),
      };
const postedAt = (post) =>
  post.createdAt ??
  new Date(
    `${post.date || demoDate}T${String(post.hour).padStart(2, '0')}:${String(post.minute || 0).padStart(2, '0')}:00`,
  ).getTime();
const isLive = (post, now = demoMoment().date.getTime()) =>
  postedAt(post) <= now && now < postedAt(post) + dayMs;
let expiryTimer;
function scheduleExpiry() {
  clearTimeout(expiryTimer);
  const now = demoMoment().date.getTime();
  const next = Math.min(
    ...[...friendsPosts, ...ownPosts, ...publicPosts]
      .filter((post) => isLive(post, now))
      .map((post) => postedAt(post) + dayMs),
  );
  if (Number.isFinite(next))
    expiryTimer = setTimeout(expireFeed, Math.max(20, next - now + 20));
}
function expireFeed() {
  hideLikesPreview();
  if (likesPost && !likesPost.isOwn && !isLive(likesPost)) closeLikes();
  if (
    viewedPost &&
    (viewerFromFeed || !viewedPost.isOwn) &&
    !isLive(viewedPost)
  )
    closePhoto();
  if (readingPost && !isLive(readingPost)) closeRead();
  const now = demoMoment().date.getTime();
  for (let i = friendsPosts.length - 1; i >= 0; i--) {
    if (postedAt(friendsPosts[i]) + dayMs <= now) {
      if (friendsPosts[i].photo) URL.revokeObjectURL(friendsPosts[i].photo);
      friendsPosts.splice(i, 1);
    }
  }
  const live = [...friendsPosts, ...ownPosts]
    .filter((post) => post.audience !== 'private' && isLive(post, now))
    .sort(newestFirst);
  if (
    live.length !== feedItems.length ||
    live.some((post, i) => post !== feedItems[i])
  ) {
    renderFeed([...friendsPosts, ...ownPosts]);
  }
  renderJournal();
  renderExplore();
  if (!$('person-viewer').hidden) renderPersonPosts();
  scheduleExpiry();
}

// Shared DOM and speech-bubble rendering
// ResizeObserver redraws one continuous SVG outline and the matching photo
// mask.
const time = (h, minute = '00') =>
  (h % 12 || 12) + ':' + minute + ' ' + (h % 24 < 12 ? 'AM' : 'PM');
function element(tag, cls, text) {
  const el = document.createElement(tag);
  if (cls) el.className = cls;
  if (text) el.textContent = text;
  return el;
}
// Draw the body and curved tail as one outline, with no overlapping borders.
const bubbleObserver = new ResizeObserver((entries) => {
  entries.forEach(({ target }) => {
    const width = target.clientWidth,
      height = target.clientHeight;
    if (!width || !height) return;
    const svg = target.querySelector('.bubble-outline');
    if (target.matches('.discover-front,.discover-back')) {
      const right = width - 0.5,
        bottom = height - 0.5;
      const outline = `M 17 .5 H ${right - 10} Q ${right} .5 ${right} 10.5 V ${bottom - 10} Q ${right} ${bottom} ${right - 10} ${bottom} H .5 Q 7.5 ${bottom - 4} 7.5 ${bottom - 13} V 10.5 Q 7.5 .5 17 .5 Z`;
      svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
      svg.firstElementChild.setAttribute('d', outline);
      if (target.classList.contains('discover-back')) {
        const transform =
          target.closest('.discover-tile').dataset.side === 'right'
            ? `translate(${width} 0) scale(-1 1)`
            : '';
        const mask = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}"><path fill="white" transform="${transform}" d="${outline}"/></svg>`;
        target.style.setProperty(
          '--photo-mask',
          `url("data:image/svg+xml,${encodeURIComponent(mask)}")`,
        );
      }
      return;
    }
    const left = 14.5,
      right = width + 13.5,
      bottom = height - 0.5,
      r = Math.min(32, (height - 1) / 2, (width - 1) / 2);
    svg.setAttribute('viewBox', `0 0 ${width + 28} ${height}`);
    const outline = [
      `M ${left + r} .5 H ${right - r} Q ${right} .5 ${right} ${r}`,
      `V ${bottom - r} Q ${right} ${bottom} ${right - r} ${bottom}`,
      `H ${left + 24} C ${left + 9} ${bottom} ${left + 1} ${bottom + 1} ${left - 10} ${bottom}`,
      `C ${left - 13} ${bottom} ${left - 14} ${bottom - 1} ${left - 11} ${bottom - 4}`,
      `C ${left - 3} ${bottom - 12} ${left} ${bottom - 18} ${left} ${bottom - r}`,
      `V ${r} Q ${left} .5 ${left + r} .5 Z`,
    ].join(' ');
    svg.firstElementChild.setAttribute('d', outline);
    if (target.id === 'viewer-blurb') {
      // Mask the entire glass layer, including its backdrop blur, to the same bubble outline.
      const mask = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width + 28} ${height}"><path fill="white" d="${outline}"/></svg>`;
      target.style.setProperty(
        '--glass-mask',
        `url("data:image/svg+xml,${encodeURIComponent(mask)}")`,
      );
    }
  });
});
function addBubbleOutline(card) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('class', 'bubble-outline');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  svg.append(document.createElementNS('http://www.w3.org/2000/svg', 'path'));
  card.prepend(svg);
  bubbleObserver.observe(card);
}
function clearBubbles(container) {
  container
    .querySelectorAll('.blurb-card')
    .forEach((card) => bubbleObserver.unobserve(card));
  container.replaceChildren();
}
function authorLine(post) {
  const byline = element('div', 'byline');
  const person = identity(post),
    author = element('span', 'author-identity');
  author.append(
    element('strong', '', person.name),
    element('span', 'handle', '@' + person.username),
  );
  byline.append(author);
  if (post.isOwn) byline.append(element('span', 'own-label', 'you'));
  return byline;
}
function timestamp(post) {
  const minute = String(post.minute ?? 0).padStart(2, '0');
  const day = post.date || demoDate;
  const label = element(
    'time',
    'blurb-time',
    dateLabel.format(new Date(day + 'T12:00:00')) +
      ' · ' +
      time(post.hour, minute).toLowerCase(),
  );
  label.dateTime = `${day}T${String(post.hour).padStart(2, '0')}:${minute}`;
  return label;
}

// Reactions and liker lists
// Blurb hearts have counts. Photo hearts use independent state and never
// increment those counts.
const likePosts = new WeakMap();
const likeNumber = new Intl.NumberFormat('en', {
  notation: 'compact',
  maximumFractionDigits: 1,
});
const viewPosts = new WeakMap(),
  viewedPublicPosts = new WeakSet();
function updateViewCount(label, post) {
  const count = Math.max(0, Number(post.viewCount) || 0);
  label.querySelector('span').textContent = likeNumber
    .format(count)
    .toLowerCase();
  label.setAttribute(
    'aria-label',
    count + ' ' + (count === 1 ? 'view' : 'views'),
  );
}
function createViewCount(post) {
  const label = element('span', 'view-count');
  label.setAttribute('role', 'img');
  const count = element('span');
  count.setAttribute('aria-hidden', 'true');
  label.append(createIcon('eye'), count);
  viewPosts.set(label, post);
  updateViewCount(label, post);
  return label;
}
function recordPublicView(post) {
  if (post.audience !== 'public' || viewedPublicPosts.has(post)) return;
  viewedPublicPosts.add(post);
  post.viewCount = (post.viewCount || 0) + 1;
  document.querySelectorAll('.view-count').forEach((label) => {
    if (viewPosts.get(label) === post) updateViewCount(label, post);
  });
}
const likeCounters = new WeakMap();
let likesPost = null,
  likesOpener = null,
  previewPost = null,
  previewOpener = null,
  likesHoverTimer;
const blurbLikers = (post) => [
  ...new Set([...(post.likers || []), ...(post.liked ? [profile] : [])]),
];
function hideLikesPreview() {
  clearTimeout(likesHoverTimer);
  $('likes-preview').hidden = true;
  previewPost = null;
  previewOpener = null;
}
function showLikesPreview(post, opener) {
  if (
    !opener.isConnected ||
    opener.closest('[inert]') ||
    !$('likes-viewer').hidden
  )
    return;
  previewPost = post;
  previewOpener = opener;
  const names = blurbLikers(post),
    preview = $('likes-preview');
  preview.replaceChildren(
    element(
      'strong',
      '',
      names.length
        ? names
            .slice(0, 3)
            .map((person) => (person === profile ? 'you' : person.name))
            .join(', ') +
            (names.length > 3 ? ' + ' + (names.length - 3) + ' more' : '')
        : 'no likes yet',
    ),
    element(
      'small',
      '',
      names.length ? 'view all · ' + names.length : 'view likes',
    ),
  );
  preview.hidden = false;
  const frame = document.querySelector('.phone').getBoundingClientRect(),
    anchor = opener.getBoundingClientRect();
  preview.style.left =
    Math.max(
      12,
      Math.min(
        anchor.left - frame.left,
        frame.width - preview.offsetWidth - 12,
      ),
    ) + 'px';
  preview.style.top =
    Math.max(12, anchor.top - frame.top - preview.offsetHeight - 6) + 'px';
}
function wireLikesPreview(button, post) {
  button.addEventListener('pointerenter', (event) => {
    if (event.pointerType !== 'mouse') return;
    clearTimeout(likesHoverTimer);
    likesHoverTimer = setTimeout(() => showLikesPreview(post, button), 240);
  });
  button.addEventListener('pointerleave', () => {
    clearTimeout(likesHoverTimer);
    likesHoverTimer = setTimeout(hideLikesPreview, 180);
  });
}
function openLikes(post, opener) {
  if (!post.isOwn && !isLive(post)) return;
  hideLikesPreview();
  finishJournalTransition();
  stopMotion();
  position = targetBlurb = activeBlurb;
  paintDeck();
  likesPost = post;
  likesOpener = opener;
  const list = $('post-likes-list'),
    names = blurbLikers(post);
  list.replaceChildren();
  $('post-likes-title').textContent =
    'liked by' + (names.length ? ' · ' + names.length : '');
  if (!names.length)
    list.append(element('p', 'activity-empty', 'no likes yet.'));
  names.forEach((person) => {
    const row = element('div', 'people-row');
    row.setAttribute('role', 'listitem');
    row.append(personIdentity(person));
    if (person === profile) {
      row.querySelector('.relationship-label').remove();
      row.append(element('span', 'you-label', 'you'));
    }
    list.append(row);
  });
  $('likes-viewer').hidden = false;
  list.scrollTop = 0;
  syncOverlays();
  $('post-likes-title').focus({ preventScroll: true });
}
function closeLikes() {
  $('likes-viewer').hidden = true;
  likesPost = null;
  syncOverlays();
  if (likesOpener?.isConnected && !likesOpener.closest('[hidden],[inert]'))
    likesOpener.focus({ preventScroll: true });
  else if (!$('journal').hidden)
    $('journal-' + journalTab + '-tab').focus({ preventScroll: true });
  else
    document
      .querySelector('.view:not([hidden]) h1')
      ?.focus({ preventScroll: true });
  likesOpener = null;
}
$('likes-preview').addEventListener('pointerenter', () =>
  clearTimeout(likesHoverTimer),
);
$('likes-preview').addEventListener('pointerleave', () => {
  likesHoverTimer = setTimeout(hideLikesPreview, 180);
});
$('likes-preview').addEventListener('focus', () =>
  clearTimeout(likesHoverTimer),
);
$('likes-preview').addEventListener('click', () => {
  if (previewPost) openLikes(previewPost, previewOpener);
});
$('close-likes').addEventListener('click', closeLikes);
$('likes-viewer').addEventListener('click', (event) => {
  if (event.target === $('likes-viewer')) closeLikes();
});
$('likes-viewer').addEventListener('keydown', (event) => {
  if (event.key === 'Escape') {
    event.preventDefault();
    event.stopPropagation();
    closeLikes();
  }
  if (event.key === 'Tab') {
    event.preventDefault();
    $('close-likes').focus({ preventScroll: true });
  }
});
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') hideLikesPreview();
});
document.addEventListener('scroll', hideLikesPreview, true);
document.addEventListener('wheel', hideLikesPreview, { passive: true });
window.addEventListener('resize', hideLikesPreview);
function wireLikeHold(button, post) {
  let timer,
    origin = null,
    suppressClick = false;
  const cancel = () => {
    clearTimeout(timer);
    origin = null;
  };
  button.setAttribute(
    'aria-description',
    'hold to see who liked this blurb, or press shift f10',
  );
  button.addEventListener('pointerdown', (event) => {
    suppressClick = false;
    if (!event.isPrimary || event.button !== 0 || event.pointerType === 'mouse')
      return;
    cancel();
    origin = { x: event.clientX, y: event.clientY };
    timer = setTimeout(() => {
      if (!button.isConnected || button.closest('[hidden],[inert]')) return;
      suppressClick = true;
      origin = null;
      openLikes(post, button);
    }, 450);
  });
  button.addEventListener('pointermove', (event) => {
    if (
      origin &&
      Math.hypot(event.clientX - origin.x, event.clientY - origin.y) > 10
    ) {
      suppressClick = true;
      cancel();
    }
  });
  ['pointerup', 'pointercancel', 'pointerleave', 'lostpointercapture'].forEach(
    (type) => button.addEventListener(type, cancel),
  );
  button.addEventListener('contextmenu', (event) => {
    event.preventDefault();
    cancel();
    suppressClick = true;
    if ($('likes-viewer').hidden) openLikes(post, button);
  });
  button.addEventListener('keydown', (event) => {
    if (event.key === 'F10' && event.shiftKey) {
      event.preventDefault();
      openLikes(post, button);
    }
  });
  button.addEventListener(
    'click',
    (event) => {
      if (suppressClick) {
        suppressClick = false;
        event.preventDefault();
        event.stopImmediatePropagation();
      }
    },
    true,
  );
  wireLikesPreview(button, post);
}
function updateLikeButton(button, post) {
  const kind = button.dataset.likeKind || 'blurb',
    liked = kind === 'photo' ? post.photoLiked : post.liked;
  button.setAttribute('aria-pressed', String(!!liked));
  const count = blurbLikers(post).length,
    counter = likeCounters.get(button);
  if (counter) {
    counter.textContent = likeNumber.format(count).toLowerCase();
    counter.hidden = count === 0;
    counter.setAttribute(
      'aria-label',
      'view ' +
        count +
        ' ' +
        (count === 1 ? 'like' : 'likes') +
        ' on blurb by ' +
        identity(post).name,
    );
  }
  const action = liked ? 'unlike' : 'like';
  button.title = kind === 'photo' ? action + ' this photo' : '';
  button.setAttribute(
    'aria-label',
    action +
      ' ' +
      kind +
      ' by ' +
      identity(post).name +
      (kind === 'photo'
        ? ''
        : ', ' + count + ' ' + (count === 1 ? 'like' : 'likes')),
  );
}
const likeFeedback = new WeakMap();
function createLikeButton(post, kind = 'blurb') {
  const button = element('button', 'like-button');
  button.type = 'button';
  button.dataset.likeKind = kind;
  button.append(createIcon('heart'));
  if (kind === 'blurb') wireLikeHold(button, post);
  likePosts.set(button, post);
  updateLikeButton(button, post);
  button.addEventListener('click', () => {
    hideLikesPreview();
    if (kind === 'photo') post.photoLiked = !post.photoLiked;
    else post.liked = !post.liked;
    // Update both views without rebuilding the deck or moving the focused card.
    document.querySelectorAll('.like-button').forEach((other) => {
      if (likePosts.get(other) === post) updateLikeButton(other, post);
    });
    likeFeedback.get(button)?.cancel();
    if (
      !motionQuery.matches &&
      (kind === 'photo' ? post.photoLiked : post.liked)
    ) {
      const feedback = button
        .querySelector('svg')
        .animate(
          [
            { transform: 'scale(1)' },
            { transform: 'scale(1.12)' },
            { transform: 'scale(1)' },
          ],
          { duration: 190, easing: 'ease-out' },
        );
      likeFeedback.set(button, feedback);
    }
    if (
      !$('journal').hidden &&
      $('photo-viewer').hidden &&
      $('read-viewer').hidden
    ) {
      const restoreFocus =
        !!button.closest('#journal-liked-posts,#journal-tagged-posts') &&
        document.activeElement === button;
      renderJournalCollections();
      if (restoreFocus) focusJournalCollection(post, 'blurb');
    }
  });
  return button;
}
function blurbFooter(post, pinnable = false) {
  const footer = element('div', 'blurb-footer'),
    button =
      post.audience === 'public'
        ? createViewCount(post)
        : createLikeButton(post);
  const reactions = element('div', 'blurb-reactions');
  reactions.append(button);
  if (post.audience !== 'public') {
    const counter = element('button', 'likes-count-button');
    counter.type = 'button';
    counter.setAttribute('aria-haspopup', 'dialog');
    counter.setAttribute('aria-controls', 'likes-viewer');
    likeCounters.set(button, counter);
    updateLikeButton(button, post);
    counter.addEventListener('pointerenter', hideLikesPreview);
    counter.addEventListener('click', () => openLikes(post, counter));
    reactions.append(counter);
  }
  if (post.photo) {
    const photo = element('button', 'photo-button');
    photo.type = 'button';
    photo.setAttribute('aria-label', 'view photo from ' + identity(post).name);
    photo.setAttribute('aria-haspopup', 'dialog');
    photo.append($('add-photo').querySelector('svg').cloneNode(true));
    photo.addEventListener('click', () => openPhoto(post, photo));
    reactions.append(photo);
  }
  if (pinnable && post.isOwn && post.audience !== 'private')
    reactions.append(createPinButton(post));
  if (post.tags?.length && post.audience !== 'private')
    footer.append(
      element(
        'p',
        'blurb-tags',
        'with ' + post.tags.map((person) => '@' + person.username).join(' · '),
      ),
    );
  footer.append(reactions, timestamp(post));
  return footer;
}

// Pinned blurbs
// Pins keep your own public blurbs visible in the journal beyond the live
// window.
const pinPosts = new WeakMap();
function createPinButton(post) {
  const button = element('button', 'pin-button');
  button.type = 'button';
  pinPosts.set(button, post);
  button.setAttribute('aria-pressed', String(!!post.pinned));
  button.setAttribute(
    'aria-label',
    post.pinned ? 'unpin from profile' : 'pin to profile',
  );
  button.title = post.pinned
    ? 'unpin from profile'
    : post.audience === 'private'
      ? 'keep on your profile, visible only to you'
      : 'keep on your profile beyond 24 hours';
  button.append(createIcon('pin'));
  button.addEventListener('click', () => {
    const source = button.closest('.view').id;
    post.pinned = !post.pinned;
    renderJournal();
    $(
      source === 'archive' ? 'archive-pin-status' : 'profile-pin-status',
    ).textContent = post.pinned
      ? post.audience === 'private'
        ? 'pinned, still just for you.'
        : 'pinned to your profile.'
      : isLive(post)
        ? 'unpinned.'
        : 'unpinned. kept in your private archive.';
    const replacement = [...$(source).querySelectorAll('.pin-button')].find(
      (other) => pinPosts.get(other) === post,
    );
    (replacement || $(source + '-title')).focus({ preventScroll: true });
  });
  return button;
}

// Explore grid
// Builds two columns, tracks visible public posts, and appends results while
// scrolling.
let exploreLimit = 12,
  exploreMatches = [],
  readingPost = null,
  readOpener = null;
const exploreViewPosts = new WeakMap();
const publicViewObserver = new IntersectionObserver(
  (entries) => {
    if ($('explore').hidden) return;
    entries.forEach((entry) => {
      if (entry.isIntersecting && entry.intersectionRatio >= 0.6) {
        recordPublicView(exploreViewPosts.get(entry.target));
        publicViewObserver.unobserve(entry.target);
      }
    });
  },
  { root: $('explore-scroll'), threshold: 0.6 },
);
function renderExplore() {
  const query = $('explore-search')
    .value.trim()
    .toLowerCase()
    .replace(/^@/, '');
  exploreMatches = publicPosts
    .filter(
      (post) =>
        post.audience === 'public' &&
        isLive(post) &&
        (!query ||
          post.name.toLowerCase().includes(query) ||
          post.username.includes(query)),
    )
    .sort(newestFirst);
  const target = $('explore-posts');
  publicViewObserver.disconnect();
  clearBubbles(target);
  if (!exploreMatches.length)
    target.append(
      element(
        'p',
        'activity-empty',
        query
          ? 'no one by that name here yet.'
          : 'a little quiet here. check in later.',
      ),
    );
  else
    target.append(
      element('div', 'explore-column'),
      element('div', 'explore-column'),
    );
  appendExplore(0);
  $('explore-results').textContent =
    exploreMatches.length +
    ' public ' +
    (exploreMatches.length === 1 ? 'blurb' : 'blurbs');
}
function appendExplore(start) {
  const target = $('explore-posts');
  exploreMatches.slice(start, exploreLimit).forEach((post, index) => {
    const tile = element('article', 'discover-tile'),
      flipper = element('div', 'discover-flipper'),
      card = element('div', 'blurb-card discover-front');
    const column = (start + index) % 2;
    tile.dataset.side = column ? 'right' : 'left';
    const open = element('button', 'discover-open');
    open.type = 'button';
    open.setAttribute('aria-label', 'read blurb by ' + post.name);
    open.setAttribute('aria-haspopup', 'dialog');
    const author = element('span', 'author-identity');
    author.append(
      element('strong', '', post.name),
      element('span', 'handle', '@' + post.username),
    );
    open.append(author, element('span', 'prose', post.body));
    open.style.setProperty(
      '--preview-lines',
      String([4, 5, 4][(start + index) % 3]),
    );
    open.addEventListener('click', () => openRead(post, open));
    const reactions = element('div', 'discover-reactions');
    reactions.append(createViewCount(post));
    card.append(open, reactions);
    flipper.append(card);
    tile.append(flipper);
    target.children[column].append(tile);
    addBubbleOutline(card);
    exploreViewPosts.set(tile, post);
    if (!viewedPublicPosts.has(post)) publicViewObserver.observe(tile);
    if (post.photo) {
      tile.classList.add('has-photo');
      const photo = element('button', 'photo-button');
      photo.type = 'button';
      photo.title = 'flip to photo';
      photo.setAttribute(
        'aria-label',
        'flip blurb to see photo by ' + post.name,
      );
      photo.setAttribute('aria-expanded', 'false');
      photo.append($('add-photo').querySelector('svg').cloneNode(true));
      reactions.append(photo);
      const back = element('div', 'blurb-card discover-back');
      back.id = 'explore-photo-' + post.username;
      back.inert = true;
      back.setAttribute('aria-hidden', 'true');
      photo.setAttribute('aria-controls', back.id);
      const returnButton = element('button', 'discover-photo-return');
      returnButton.type = 'button';
      returnButton.setAttribute(
        'aria-label',
        'flip back to blurb by ' + post.name,
      );
      const img = element('img');
      img.src = post.photo;
      img.alt = post.photoAlt || 'photo from ' + post.name;
      img.loading = 'lazy';
      img.decoding = 'async';
      returnButton.append(img);
      const heart = createLikeButton(post, 'photo');
      heart.classList.add('discover-photo-like');
      back.append(returnButton, heart);
      flipper.append(back);
      addBubbleOutline(back);
      const flip = (show) => {
        tile.classList.toggle('is-flipped', show);
        card.inert = show;
        back.inert = !show;
        card.setAttribute('aria-hidden', String(show));
        back.setAttribute('aria-hidden', String(!show));
        photo.setAttribute('aria-expanded', String(show));
        (show ? returnButton : photo).focus({ preventScroll: true });
      };
      photo.addEventListener('click', () => flip(true));
      returnButton.addEventListener('click', () => flip(false));
      tile.addEventListener('keydown', (event) => {
        if (event.key === 'Escape' && tile.classList.contains('is-flipped')) {
          event.preventDefault();
          flip(false);
        }
      });
    }
  });
  $('explore-more').textContent =
    exploreMatches.length && exploreLimit >= exploreMatches.length
      ? "that's everyone for now."
      : '';
}
const exploreObserver = new IntersectionObserver(
  (entries) => {
    if (
      $('explore').hidden ||
      !entries.some((entry) => entry.isIntersecting) ||
      exploreLimit >= exploreMatches.length
    )
      return;
    const start = exploreLimit;
    exploreLimit += 12;
    appendExplore(start);
  },
  { root: $('explore-scroll'), rootMargin: '300px' },
);
exploreObserver.observe($('explore-more'));
$('explore-search').addEventListener('input', () => {
  exploreLimit = 12;
  renderExplore();
  $('explore-scroll').scrollTop = 0;
});
function updateExploreScroll() {
  const panel = $('explore-scroll'),
    top = Math.max(0, panel.scrollTop);
  panel.style.setProperty('--fade-top', Math.min(22, top) + 'px');
}
$('explore-scroll').addEventListener('scroll', updateExploreScroll, {
  passive: true,
});

// Overlay focus and threaded replies
// Coordinates inert layers. Reply drafts belong to their post; parentId
// preserves the reply tree.
function syncOverlays() {
  hideLikesPreview();
  const photoOpen = !$('photo-viewer').hidden,
    readOpen = !$('read-viewer').hidden,
    peopleOpen = !$('people-viewer').hidden,
    likesOpen = !$('likes-viewer').hidden,
    personOpen = !$('person-viewer').hidden;
  document
    .querySelectorAll('.topbar,main,.bottom-nav,.notes')
    .forEach(
      (el) =>
        (el.inert =
          photoOpen || readOpen || peopleOpen || likesOpen || personOpen),
    );
  $('read-viewer').inert = photoOpen || peopleOpen || likesOpen;
  $('people-viewer').inert = photoOpen || readOpen || likesOpen;
  $('photo-viewer').inert = likesOpen;
  $('person-viewer').inert = photoOpen || readOpen || peopleOpen || likesOpen;
}
const replyDrafts = new WeakMap();
let replyTarget = null,
  replyInline = false;
const replyForm = $('reply-form'),
  replyHome = document.querySelector('.read-sheet');
function saveReplyDraft() {
  if (readingPost)
    replyDrafts.set(readingPost, {
      body: $('reply-body').value,
      target: replyTarget,
      inline: replyInline,
    });
}
function updateReplyComposer() {
  const field = $('reply-body');
  const row = replyInline
    ? replyTarget
      ? $('reply-list').querySelector(
          '[data-reply-id="' + replyTarget.id + '"]',
        )
      : $('read-content').querySelector('.thread-root')
    : null;
  const anchor = row?.querySelector(
    ':scope > .reply-action,:scope > .blurb-footer',
  );
  if (anchor) {
    if (anchor.nextElementSibling !== replyForm) anchor.after(replyForm);
  } else if (replyForm.parentElement !== replyHome) replyHome.append(replyForm);
  replyForm.classList.toggle('is-inline', !!anchor);
  document.querySelectorAll('#read-viewer .reply-action').forEach((action) => {
    const selected = !!row && action.closest('.reply-row') === row;
    action.setAttribute('aria-expanded', String(selected));
    action.hidden = selected;
  });
  $('reply-target').hidden = !anchor;
  const recipient =
      replyTarget?.author || (readingPost ? identity(readingPost) : null),
    prefix = $('reply-prefix');
  $('reply-target-name').textContent =
    anchor && recipient ? 'reply to @' + recipient.username : '';
  $('reply-profile').textContent = Array.from(profile.name)[0];
  prefix.hidden = !anchor;
  prefix.textContent = anchor && recipient ? '@' + recipient.username : '';
  prefix.title = prefix.textContent;
  prefix.style.maxWidth = Math.max(20, field.clientWidth - 28) + 'px';
  field.style.setProperty(
    '--reply-prefix-width',
    anchor ? prefix.getBoundingClientRect().width + 5 + 'px' : '0px',
  );
  field.placeholder = anchor ? '' : 'leave a little reply…';
  $('send-reply').disabled = !field.value.trim();
  field.style.height = '44px';
  field.style.height = Math.min(100, Math.max(44, field.scrollHeight)) + 'px';
}
window.addEventListener('resize', () => {
  if (!$('read-viewer').hidden) updateReplyComposer();
});
document.querySelectorAll('[data-reply-emoji]').forEach((button) => {
  button.addEventListener('pointerdown', (event) => {
    if (document.activeElement === $('reply-body')) event.preventDefault();
  });
  button.addEventListener('click', () => {
    const field = $('reply-body'),
      emoji = button.dataset.replyEmoji,
      start = field.selectionStart,
      end = field.selectionEnd;
    if (field.value.length - (end - start) + emoji.length > field.maxLength) {
      $('reply-status').textContent = 'keep this reply under 500 characters.';
      return;
    }
    field.setRangeText(emoji, start, end, 'end');
    saveReplyDraft();
    updateReplyComposer();
    $('reply-status').textContent = '';
    field.focus({ preventScroll: true });
  });
});
function beginReply(reply) {
  replyTarget = reply;
  replyInline = true;
  saveReplyDraft();
  updateReplyComposer();
  $('reply-status').textContent = '';
  $('reply-body').focus({ preventScroll: true });
  const scroll = $('read-scroll'),
    bounds = replyForm.getBoundingClientRect(),
    viewport = scroll.getBoundingClientRect();
  if (bounds.bottom > viewport.bottom || bounds.top < viewport.top)
    scroll.scrollTo({
      top: scroll.scrollTop + bounds.top - viewport.top - 12,
      behavior: motionQuery.matches ? 'instant' : 'smooth',
    });
}
function conversationHeading(author, createdAt) {
  const heading = element('div', 'reply-heading'),
    avatar = element('span', 'reply-avatar', Array.from(author.name)[0]),
    byline = element('span', 'reply-identity');
  avatar.setAttribute('aria-hidden', 'true');
  byline.append(
    element('strong', '', author.name),
    element('small', '', '@' + author.username),
  );
  const minutes = Math.max(
      0,
      Math.floor((demoMoment().date.getTime() - createdAt) / 60000),
    ),
    label =
      minutes < 1
        ? 'now'
        : minutes < 60
          ? minutes + 'm'
          : minutes < 1440
            ? Math.floor(minutes / 60) + 'h'
            : Math.floor(minutes / 1440) + 'd';
  const date = element('time', '', label);
  date.dateTime = new Date(createdAt).toISOString();
  date.title = new Date(createdAt).toLocaleString().toLowerCase();
  heading.append(avatar, byline, date);
  return heading;
}
// Move the single composer into the selected branch; do not create competing
// forms.
function renderReplies(addedId) {
  if (replyForm.parentElement !== replyHome) replyHome.append(replyForm);
  const list = $('reply-list'),
    replies = readingPost?.replies || [];
  list.replaceChildren();
  $('reply-title').textContent =
    'replies' + (replies.length ? ' · ' + replies.length : '');
  if (!replies.length) {
    list.append(
      element(
        'p',
        'reply-empty',
        'a little quiet here. leave the first reply.',
      ),
    );
    return;
  }
  const childrenByParent = new Map();
  replies.forEach((reply) => {
    const parent = reply.parentId || null;
    if (!childrenByParent.has(parent)) childrenByParent.set(parent, []);
    childrenByParent.get(parent).push(reply);
  });
  const appendReply = (reply, target) => {
    const row = element('article', 'reply-row');
    row.dataset.replyId = reply.id;
    row.setAttribute('role', 'listitem');
    const heading = conversationHeading(reply.author, reply.createdAt);
    const body = element('p', 'reply-body');
    if (reply.replyTo)
      body.append(
        element('span', 'reply-to', '@' + reply.replyTo.username + ' '),
      );
    body.append(document.createTextNode(reply.body));
    const action = element('button', 'reply-action', 'reply');
    action.type = 'button';
    action.setAttribute('aria-label', 'reply to ' + reply.author.name);
    action.setAttribute('aria-controls', 'reply-form');
    action.setAttribute('aria-expanded', 'false');
    action.addEventListener('click', () => beginReply(reply));
    row.append(heading, body, action);
    target.append(row);
    const children = childrenByParent.get(reply.id) || [];
    if (children.length) {
      const branch = element('div', 'reply-children');
      branch.setAttribute('role', 'list');
      branch.setAttribute('aria-label', 'replies to ' + reply.author.name);
      row.append(branch);
      children.forEach((child) => appendReply(child, branch));
    }
    if (reply.id === addedId && !motionQuery.matches)
      row.animate(
        [
          { opacity: 0, transform: 'translateY(6px)' },
          { opacity: 1, transform: 'translateY(0)' },
        ],
        { duration: 220, easing: 'ease-out' },
      );
    return row;
  };
  (childrenByParent.get(null) || []).forEach((reply) =>
    appendReply(reply, list),
  );
}
$('reply-body').addEventListener('input', () => {
  saveReplyDraft();
  updateReplyComposer();
  $('reply-status').textContent = '';
});
$('cancel-reply').addEventListener('click', () => {
  replyTarget = null;
  replyInline = false;
  saveReplyDraft();
  updateReplyComposer();
  $('reply-body').focus({ preventScroll: true });
});
$('reply-form').addEventListener('submit', (event) => {
  event.preventDefault();
  if (!readingPost) return;
  if (!isLive(readingPost)) {
    $('reply-status').textContent = 'this blurb has had its day.';
    return;
  }
  const body = $('reply-body').value.trim().toLowerCase();
  if (!body || body.length > 500) {
    $('reply-status').textContent = body
      ? 'keep this reply under 500 characters.'
      : 'a few words first.';
    return;
  }
  const reply = {
    id: ++replyId,
    author: profile,
    body,
    createdAt: demoMoment().date.getTime(),
    parentId: replyTarget?.id || null,
    replyTo:
      replyTarget?.author || (replyInline ? identity(readingPost) : undefined),
  };
  (readingPost.replies ||= []).push(reply);
  replyTarget = null;
  replyInline = false;
  $('reply-body').value = '';
  saveReplyDraft();
  updateReplyComposer();
  renderReplies(reply.id);
  $('reply-status').textContent = 'reply added.';
  const row = $('reply-list').querySelector(
      '[data-reply-id="' + reply.id + '"]',
    ),
    scroll = $('read-scroll');
  const top =
    row.getBoundingClientRect().top -
    scroll.getBoundingClientRect().top +
    scroll.scrollTop;
  scroll.scrollTo({
    top: Math.max(0, top - 16),
    behavior: motionQuery.matches ? 'instant' : 'smooth',
  });
  $('reply-body').focus({ preventScroll: true });
});
function blockReplyInsertion(event) {
  event.preventDefault();
  $('reply-status').textContent = 'type it here. pasting is off for replies.';
}
['paste', 'drop'].forEach((type) =>
  $('reply-body').addEventListener(type, blockReplyInsertion),
);
$('reply-body').addEventListener('beforeinput', (event) => {
  if (
    event.inputType?.startsWith('insertFromPaste') ||
    event.inputType === 'insertFromDrop'
  )
    blockReplyInsertion(event);
});
function openRead(post, opener) {
  if (!isLive(post)) return;
  if (replyForm.parentElement !== replyHome) replyHome.append(replyForm);
  stopMotion();
  position = targetBlurb = activeBlurb;
  paintDeck();
  recordPublicView(post);
  readingPost = post;
  readOpener = opener;
  clearBubbles($('read-content'));
  const card = element('article', 'reply-row thread-root'),
    footer = blurbFooter(post),
    reply = element('button', 'reply-action', 'reply');
  reply.type = 'button';
  reply.setAttribute('aria-label', 'reply to blurb by ' + identity(post).name);
  reply.setAttribute('aria-controls', 'reply-form');
  reply.setAttribute('aria-expanded', 'false');
  reply.addEventListener('click', () => beginReply(null));
  footer.append(reply);
  card.append(
    conversationHeading(identity(post), postedAt(post)),
    element('p', 'reply-body', post.body),
    footer,
  );
  const topics = $('read-topics');
  topics.replaceChildren();
  topics.hidden = !post.topics?.length;
  (post.topics || []).forEach((topic) => {
    const tag = element('span', '', '#' + topic);
    tag.setAttribute('role', 'listitem');
    topics.append(tag);
  });
  $('read-content').append(card);
  $('read-viewer').setAttribute('aria-label', 'blurb by ' + post.name);
  const draft = replyDrafts.get(post);
  replyTarget = draft?.target || null;
  replyInline = !!draft?.inline;
  $('reply-body').value = draft?.body || '';
  $('reply-status').textContent = '';
  renderReplies();
  $('read-viewer').hidden = false;
  $('read-scroll').scrollTop = 0;
  updateReplyComposer();
  syncOverlays();
  $('read-viewer').focus({ preventScroll: true });
}
function closeRead() {
  saveReplyDraft();
  if (replyForm.parentElement !== replyHome) replyHome.append(replyForm);
  $('read-viewer').hidden = true;
  readingPost = null;
  syncOverlays();
  if (readOpener?.isConnected) readOpener.focus({ preventScroll: true });
  else
    document
      .querySelector('.view:not([hidden]) h1')
      ?.focus({ preventScroll: true });
  readOpener = null;
}
$('close-read').addEventListener('click', closeRead);
$('read-viewer').addEventListener('click', (event) => {
  if (event.target === $('read-viewer')) closeRead();
});
$('read-viewer').addEventListener('keydown', (event) => {
  if (event.key === 'Escape') {
    event.preventDefault();
    closeRead();
  }
  if (
    event.key === 'Enter' &&
    (event.ctrlKey || event.metaKey) &&
    event.target === $('reply-body')
  ) {
    event.preventDefault();
    $('reply-form').requestSubmit();
  }
  if (event.key === 'Tab') {
    const controls = [
        ...$('read-viewer').querySelectorAll('button,textarea'),
      ].filter(
        (control) =>
          !control.disabled &&
          !control.closest('[hidden],[inert]') &&
          control.getClientRects().length,
      ),
      index = controls.indexOf(document.activeElement);
    event.preventDefault();
    controls[
      index < 0
        ? event.shiftKey
          ? controls.length - 1
          : 0
        : (index + (event.shiftKey ? -1 : 1) + controls.length) %
          controls.length
    ].focus();
  }
});

// Friends and profile discovery
// Keeps add/follow-back/request states synchronized wherever a person appears.
const followButtons = new WeakMap(),
  relationshipLabels = new WeakMap();
let peopleFilter = 'all';
function updateFollowButton(button, person) {
  button.dataset.followState = person.following;
  button.textContent =
    person.following === 'following'
      ? 'following'
      : person.following === 'requested'
        ? 'requested'
        : person.followsYou
          ? 'follow back'
          : 'follow';
  const action =
    person.following === 'following'
      ? 'unfollow'
      : person.following === 'requested'
        ? 'cancel follow request to'
        : person.isPrivate
          ? 'request to follow'
          : 'follow';
  button.setAttribute(
    'aria-label',
    action + ' ' + person.name + (person.isPrivate ? ', private profile' : ''),
  );
  button.title =
    person.following === 'requested'
      ? 'waiting for approval; tap to cancel'
      : person.following === 'following'
        ? 'tap to unfollow'
        : person.isPrivate
          ? 'send a follow request'
          : 'follow ' + person.name;
  if (button.dataset.discovery === 'true') {
    button.textContent =
      person.following === 'following'
        ? 'added'
        : person.following === 'requested'
          ? 'requested'
          : 'add';
    button.setAttribute(
      'aria-label',
      (person.following === 'following'
        ? 'remove '
        : person.following === 'requested'
          ? 'cancel request to '
          : person.isPrivate
            ? 'request to add '
            : 'add ') + person.name,
    );
    button.title =
      person.following === 'following'
        ? 'tap to remove'
        : person.following === 'requested'
          ? 'waiting for approval; tap to cancel'
          : person.isPrivate
            ? 'send a request'
            : 'add ' + person.name;
  }
}
function updateRelationshipLabel(label, person) {
  label.textContent = person.followsYou
    ? person.following === 'following'
      ? 'mutual'
      : 'follows you'
    : person.isPrivate
      ? 'private'
      : '';
}
function syncRelationships() {
  profile.friends = people.filter(
    (person) => person.followsYou || person.following === 'following',
  ).length;
  $('profile-friends').textContent = profile.friends;
  $('open-people').setAttribute(
    'aria-label',
    'view ' + profile.friends + ' friends',
  );
  document.querySelectorAll('.follow-button').forEach((button) => {
    const person = followButtons.get(button);
    if (person) updateFollowButton(button, person);
  });
  document.querySelectorAll('.relationship-label').forEach((label) => {
    const person = relationshipLabels.get(label);
    if (person) updateRelationshipLabel(label, person);
  });
}
function createFollowButton(person) {
  const button = element('button', 'follow-button');
  button.type = 'button';
  button.dataset.person = person.username;
  followButtons.set(button, person);
  updateFollowButton(button, person);
  button.addEventListener('click', () => {
    const prior = person.following;
    person.following =
      prior === 'none'
        ? person.isPrivate
          ? 'requested'
          : 'following'
        : 'none';
    const message =
      person.following === 'requested'
        ? 'request sent to ' + person.name + '.'
        : person.following === 'following'
          ? 'you are following ' + person.name + '.'
          : prior === 'requested'
            ? 'follow request cancelled.'
            : 'you unfollowed ' + person.name + '.';
    $('people-status').textContent = message;
    $('activity-status').textContent = message;
    if (button.dataset.discovery === 'true')
      $('discovery-status').textContent =
        person.following === 'requested'
          ? 'request sent to ' + person.name + '.'
          : person.following === 'following'
            ? person.name + ' added.'
            : prior === 'requested'
              ? 'request cancelled.'
              : person.name + ' removed.';
    if (!$('person-viewer').hidden && selectedPerson === person)
      $('person-status').textContent =
        $('discovery-status').textContent || message;
    syncRelationships();
    if (!$('person-viewer').hidden && selectedPerson === person)
      renderPersonPosts();
    if (!$('people-viewer').hidden) {
      const hadFocus = document.activeElement === button;
      renderPeople();
      if (hadFocus)
        (
          [...$('people-list').querySelectorAll('.follow-button')].find(
            (other) => other.dataset.person === person.username,
          ) ||
          $('people-list').querySelector('button') ||
          $('people-title')
        ).focus({ preventScroll: true });
    }
  });
  return button;
}
let selectedPerson = null,
  personOpener = null;
function renderPersonPosts() {
  if (!selectedPerson) return;
  const target = $('person-posts'),
    restoreFocus = target.contains(document.activeElement);
  clearBubbles(target);
  const locked =
    selectedPerson.isPrivate && selectedPerson.following !== 'following';
  const posts = locked
    ? []
    : publicPosts
        .filter(
          (post) =>
            post.audience === 'public' &&
            post.username === selectedPerson.username &&
            isLive(post),
        )
        .sort(newestFirst);
  $('person-meta').textContent = selectedPerson.isPrivate
    ? 'private profile'
    : posts.length + ' ' + (posts.length === 1 ? 'live blurb' : 'live blurbs');
  if (!posts.length)
    target.append(
      element(
        'p',
        'profile-empty',
        locked
          ? selectedPerson.following === 'requested'
            ? 'request sent. their blurbs stay private until they accept.'
            : 'their blurbs are private. send a request to get to know them.'
          : 'a little quiet here. no live blurbs right now.',
      ),
    );
  posts.forEach((post) => {
    const card = element('article', 'blurb-card'),
      open = element('button', 'person-post-open');
    open.type = 'button';
    open.setAttribute('aria-label', 'open blurb and replies by ' + post.name);
    open.setAttribute('aria-haspopup', 'dialog');
    open.append(element('p', 'prose', post.body));
    open.addEventListener('click', () => openRead(post, open));
    card.append(open, blurbFooter(post));
    target.append(card);
    addBubbleOutline(card);
  });
  if (restoreFocus) $('person-title').focus({ preventScroll: true });
}
function openPerson(person, opener) {
  stopPeopleScroll();
  selectedPerson = person;
  personOpener = opener;
  $('person-title').textContent = person.name;
  $('person-handle').textContent = '@' + person.username;
  $('person-avatar').textContent = Array.from(person.name)[0];
  $('person-status').textContent = '';
  const button = createFollowButton(person);
  button.dataset.discovery = 'true';
  updateFollowButton(button, person);
  $('person-follow').replaceChildren(button);
  renderPersonPosts();
  $('person-viewer').hidden = false;
  $('person-posts').scrollTop = 0;
  syncOverlays();
  $('person-title').focus({ preventScroll: true });
}
function closePerson() {
  $('person-viewer').hidden = true;
  selectedPerson = null;
  syncOverlays();
  if (personOpener?.isConnected) personOpener.focus({ preventScroll: true });
  else $('discover-people-toggle').focus({ preventScroll: true });
  personOpener = null;
}
$('close-person').addEventListener('click', closePerson);
$('person-viewer').addEventListener('click', (event) => {
  if (event.target === $('person-viewer')) closePerson();
});
$('person-viewer').addEventListener('keydown', (event) => {
  if (event.key === 'Escape') {
    event.preventDefault();
    closePerson();
  }
  if (event.key === 'Tab') {
    event.preventDefault();
    const controls = [...$('person-viewer').querySelectorAll('button')].filter(
        (button) => !button.disabled && !button.closest('[hidden],[inert]'),
      ),
      index = controls.indexOf(document.activeElement);
    controls[
      index < 0
        ? event.shiftKey
          ? controls.length - 1
          : 0
        : (index + (event.shiftKey ? -1 : 1) + controls.length) %
          controls.length
    ].focus();
  }
});
function renderSuggestedPeople() {
  stopPeopleScroll();
  const list = $('suggested-people'),
    scroll = list.scrollLeft;
  list.replaceChildren();
  suggestedPeople.forEach((person) => {
    const card = element('article', 'suggested-person');
    card.setAttribute('role', 'listitem');
    const open = element('button', 'suggested-profile-open');
    open.type = 'button';
    open.setAttribute('aria-label', 'view profile of ' + person.name);
    open.setAttribute('aria-haspopup', 'dialog');
    open.setAttribute('aria-controls', 'person-viewer');
    open.addEventListener('click', () => openPerson(person, open));
    card.append(open);
    const avatar = element('span', 'avatar', Array.from(person.name)[0]);
    avatar.setAttribute('aria-hidden', 'true');
    const button = createFollowButton(person);
    button.dataset.discovery = 'true';
    updateFollowButton(button, person);
    card.append(
      avatar,
      element('strong', '', person.name),
      element('small', '', '@' + person.username),
      element(
        'span',
        'suggestion-context',
        person.isPrivate ? 'private profile' : 'from explore',
      ),
      button,
    );
    list.append(card);
  });
  list.scrollLeft = scroll;
}
$('discover-people-toggle').addEventListener('click', () => {
  const button = $('discover-people-toggle'),
    panel = $('discover-people'),
    open = button.getAttribute('aria-expanded') !== 'true';
  if (open) renderSuggestedPeople();
  else {
    stopPeopleScroll();
    if (panel.contains(document.activeElement))
      button.focus({ preventScroll: true });
  }
  button.setAttribute('aria-expanded', String(open));
  panel.inert = !open;
  panel.setAttribute('aria-hidden', String(!open));
  panel.classList.toggle('is-open', open);
});
$('discover-people').addEventListener('keydown', (event) => {
  if (event.key === 'Escape') {
    event.preventDefault();
    $('discover-people-toggle').click();
    $('discover-people-toggle').focus({ preventScroll: true });
  }
});
let peopleScrollFrame = 0,
  peopleScrollTarget = 0,
  peopleScrollTime = 0,
  peopleScrollDirection = 0;
function stopPeopleScroll() {
  cancelAnimationFrame(peopleScrollFrame);
  peopleScrollFrame = 0;
  peopleScrollDirection = 0;
}
function animatePeopleScroll(now) {
  const list = $('suggested-people'),
    elapsed = Math.min(40, now - peopleScrollTime);
  peopleScrollTime = now;
  peopleScrollTarget = Math.max(
    0,
    Math.min(list.scrollWidth - list.clientWidth, peopleScrollTarget),
  );
  const remaining = peopleScrollTarget - list.scrollLeft;
  if (Math.abs(remaining) < 2.5) {
    list.scrollLeft = peopleScrollTarget;
    peopleScrollFrame = 0;
    return;
  }
  const step = Math.max(1, Math.abs(remaining) * (1 - Math.exp(-elapsed / 55)));
  list.scrollLeft += Math.sign(remaining) * Math.min(Math.abs(remaining), step);
  peopleScrollFrame = requestAnimationFrame(animatePeopleScroll);
}
$('suggested-people').addEventListener(
  'wheel',
  (event) => {
    const list = $('suggested-people');
    if (
      event.ctrlKey ||
      Math.abs(event.deltaX) >= Math.abs(event.deltaY) ||
      list.scrollWidth <= list.clientWidth
    ) {
      stopPeopleScroll();
      return;
    }
    event.preventDefault();
    const unit =
      event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? list.clientWidth : 1;
    const direction = Math.sign(event.deltaY);
    if (!peopleScrollFrame || direction !== peopleScrollDirection)
      peopleScrollTarget = list.scrollLeft;
    peopleScrollDirection = direction;
    peopleScrollTarget = Math.max(
      0,
      Math.min(
        list.scrollWidth - list.clientWidth,
        peopleScrollTarget + event.deltaY * unit,
      ),
    );
    if (motionQuery.matches) {
      stopPeopleScroll();
      list.scrollLeft = peopleScrollTarget;
      return;
    }
    if (!peopleScrollFrame) {
      peopleScrollTime = performance.now();
      peopleScrollFrame = requestAnimationFrame(animatePeopleScroll);
    }
  },
  { passive: false },
);
$('suggested-people').addEventListener('pointerdown', stopPeopleScroll, {
  passive: true,
});
window.addEventListener('resize', stopPeopleScroll);
function personIdentity(person) {
  const line = element('div', 'request-person'),
    avatar = element('span', 'avatar', person.name[0]),
    info = element('div'),
    name = element('div', 'people-name'),
    label = element('span', 'relationship-label');
  avatar.setAttribute('aria-hidden', 'true');
  relationshipLabels.set(label, person);
  updateRelationshipLabel(label, person);
  name.append(element('strong', '', person.name), label);
  info.append(name, element('small', '', '@' + person.username));
  line.append(avatar, info);
  return line;
}
function renderPeople() {
  const list = $('people-list'),
    scroll = list.scrollTop;
  list.replaceChildren();
  const shown = people.filter((person) =>
    peopleFilter === 'following'
      ? person.following === 'following'
      : peopleFilter === 'followers'
        ? person.followsYou
        : person.followsYou || person.following !== 'none',
  );
  if (!shown.length)
    list.append(element('p', 'activity-empty', 'no one here just yet.'));
  shown.forEach((person) => {
    const row = element('div', 'people-row');
    row.append(personIdentity(person), createFollowButton(person));
    list.append(row);
  });
  list.scrollTop = scroll;
  document
    .querySelectorAll('[data-people-filter]')
    .forEach((button) =>
      button.setAttribute(
        'aria-pressed',
        String(button.dataset.peopleFilter === peopleFilter),
      ),
    );
}
$('open-people').addEventListener('click', () => {
  peopleFilter = 'all';
  $('people-status').textContent = '';
  renderPeople();
  $('people-viewer').hidden = false;
  $('people-list').scrollTop = 0;
  syncOverlays();
  $('people-title').focus({ preventScroll: true });
});
function closePeople() {
  $('people-viewer').hidden = true;
  syncOverlays();
  $('open-people').focus({ preventScroll: true });
}
$('close-people').addEventListener('click', closePeople);
$('people-viewer').addEventListener('click', (event) => {
  if (event.target === $('people-viewer')) closePeople();
});
$('people-viewer').addEventListener('keydown', (event) => {
  if (event.key === 'Escape') {
    event.preventDefault();
    closePeople();
  }
  if (event.key === 'Tab') {
    const controls = [...$('people-viewer').querySelectorAll('button')],
      index = controls.indexOf(document.activeElement);
    event.preventDefault();
    controls[
      index < 0
        ? event.shiftKey
          ? controls.length - 1
          : 0
        : (index + (event.shiftKey ? -1 : 1) + controls.length) %
          controls.length
    ].focus();
  }
});
document.querySelectorAll('[data-people-filter]').forEach((button) =>
  button.addEventListener('click', () => {
    peopleFilter = button.dataset.peopleFilter;
    renderPeople();
    $('people-list').scrollTop = 0;
  }),
);

// Journal collections and tab transitions
// Renders feed, liked, tagged, and private collections with the shared post
// renderer.
let journalTab = 'feed';
let journalAnimations = [],
  journalOutgoing = null;
function finishJournalTransition() {
  journalAnimations.forEach((animation) => animation.cancel());
  journalAnimations = [];
  if (journalOutgoing) {
    journalOutgoing.hidden = true;
    journalOutgoing.inert = false;
    journalOutgoing.removeAttribute('aria-hidden');
    journalOutgoing.style.removeProperty('position');
    journalOutgoing.style.removeProperty('inset');
    journalOutgoing = null;
  }
}
const journalCollectionPosts = new WeakMap();
function renderJournalCollections() {
  const available = [...ownPosts, ...friendsPosts, ...publicPosts].filter(
    (post) => post.audience !== 'private' && (post.isOwn || isLive(post)),
  );
  for (const kind of ['liked', 'tagged']) {
    const target = $('journal-' + kind + '-posts');
    clearBubbles(target);
    const posts = available
      .filter((post) =>
        kind === 'liked'
          ? post.liked || post.photoLiked
          : post.tags?.includes(profile),
      )
      .sort(newestFirst);
    if (!posts.length) {
      target.append(
        element(
          'p',
          'profile-empty',
          kind === 'liked'
            ? 'the blurbs and photos you like will show up here.'
            : 'when someone tags you, their blurb will show up here.',
        ),
      );
      continue;
    }
    posts.forEach((post) => {
      const card = element(
          'article',
          'blurb-card' + (post.isOwn ? ' is-own' : ''),
        ),
        byline = authorLine(post);
      const context =
        kind === 'tagged'
          ? 'tagged you'
          : post.photoLiked
            ? post.liked
              ? 'blurb + photo liked'
              : 'photo liked'
            : '';
      if (context) byline.append(element('span', 'journal-context', context));
      card.append(byline, element('p', 'prose', post.body), blurbFooter(post));
      journalCollectionPosts.set(card, post);
      target.append(card);
      addBubbleOutline(card);
    });
  }
  updateJournalFade();
}
function focusJournalCollection(post, kind) {
  const panel = $(
    journalTab === 'feed'
      ? 'journal-posts'
      : 'journal-' + journalTab + '-posts',
  );
  const card = [...panel.querySelectorAll('article')].find(
    (article) => journalCollectionPosts.get(article) === post,
  );
  (
    card?.querySelector(kind === 'photo' ? '.photo-button' : '.like-button') ||
    $('journal-' + journalTab + '-tab')
  ).focus({ preventScroll: true });
}
function selectJournalTab(name) {
  if (name === journalTab) return;
  hideLikesPreview();
  finishJournalTransition();
  const buttons = [...document.querySelectorAll('[data-journal-tab]')];
  const previous = buttons.findIndex(
      (button) => button.dataset.journalTab === journalTab,
    ),
    next = buttons.findIndex((button) => button.dataset.journalTab === name);
  if (next < 0) return;
  const outgoing = $(buttons[previous].getAttribute('aria-controls')),
    incoming = $(buttons[next].getAttribute('aria-controls'));
  const container = document.querySelector('.journal-panels'),
    oldHeight = container.getBoundingClientRect().height;
  const animate = !motionQuery.matches && !$('journal').hidden,
    direction = next > previous ? 1 : -1;
  journalTab = name;
  document
    .querySelector('.journal-tabs')
    .style.setProperty('--journal-tab-index', next);
  buttons.forEach((button) => {
    const selected = button.dataset.journalTab === name;
    button.setAttribute('aria-selected', String(selected));
    button.tabIndex = selected ? 0 : -1;
    $(button.getAttribute('aria-controls')).hidden = !selected;
  });
  renderJournalCollections();
  if (!animate) return;
  const newHeight = container.getBoundingClientRect().height;
  journalOutgoing = outgoing;
  outgoing.hidden = false;
  outgoing.inert = true;
  outgoing.setAttribute('aria-hidden', 'true');
  outgoing.style.position = 'absolute';
  outgoing.style.inset = '0 0 auto';
  const timing = {
    duration: 240,
    easing: 'cubic-bezier(.22,1,.36,1)',
    fill: 'both',
  };
  journalAnimations = [
    outgoing.animate(
      [
        { opacity: 1, transform: 'translateX(0)' },
        { opacity: 0, transform: `translateX(${-direction * 8}px)` },
      ],
      { ...timing, duration: 192, easing: 'cubic-bezier(.4,0,1,1)' },
    ),
    incoming.animate(
      [
        { opacity: 0, transform: `translateX(${direction * 8}px)` },
        { opacity: 1, transform: 'translateX(0)' },
      ],
      timing,
    ),
    container.animate(
      [{ height: oldHeight + 'px' }, { height: newHeight + 'px' }],
      timing,
    ),
  ];
  journalAnimations[1].finished.then(
    () => {
      finishJournalTransition();
      updateJournalFade();
    },
    () => {},
  );
}
document.querySelectorAll('[data-journal-tab]').forEach((button) => {
  button.addEventListener('click', () =>
    selectJournalTab(button.dataset.journalTab),
  );
  button.addEventListener('keydown', (event) => {
    const tabs = [...document.querySelectorAll('[data-journal-tab]')],
      index = tabs.indexOf(button);
    const next =
      event.key === 'ArrowRight'
        ? (index + 1) % tabs.length
        : event.key === 'ArrowLeft'
          ? (index + tabs.length - 1) % tabs.length
          : event.key === 'Home'
            ? 0
            : event.key === 'End'
              ? tabs.length - 1
              : null;
    if (next === null) return;
    event.preventDefault();
    selectJournalTab(tabs[next].dataset.journalTab);
    tabs[next].focus({ preventScroll: true });
  });
});
function renderJournal() {
  $('journal-title').textContent = profile.name;
  $('profile-handle').textContent = '@' + profile.username;
  $('journal-username').textContent = '@' + profile.username;
  $('journal-username').title = '@' + profile.username;
  $('profile-bio').textContent = profile.bio;
  $('profile-bio').hidden = !profile.bio;
  $('profile-initial').textContent = Array.from(profile.name)[0];
  document.querySelector('.avatar>span').textContent = Array.from(
    profile.name,
  )[0];
  $('profile-blurbs').textContent = ownPosts.length;
  syncRelationships();
  renderPosts(
    $('journal-posts'),
    ownPosts.filter(
      (post) => post.audience !== 'private' && (isLive(post) || post.pinned),
    ),
  );
  renderPosts(
    $('archive-posts'),
    ownPosts.filter((post) => post.audience !== 'private' && !isLive(post)),
    true,
  );
  renderPosts(
    $('journal-private-posts'),
    ownPosts.filter((post) => post.audience === 'private'),
    true,
  );
  renderJournalCollections();
  updateJournalFade();
}
function renderPosts(target, posts, archive = false) {
  clearBubbles(target);
  let previous;
  if (!posts.length) {
    target.append(
      element(
        'p',
        'profile-empty',
        target.id === 'journal-private-posts'
          ? 'just for you. your private blurbs will stay here.'
          : archive
            ? 'your older blurbs will find a home here.'
            : 'a little quiet here. new blurbs stay for a day; pin a favourite to keep it.',
      ),
    );
    return;
  }
  [...posts]
    .sort(
      (a, b) =>
        (archive ? 0 : Number(!!b.pinned) - Number(!!a.pinned)) ||
        newestFirst(a, b),
    )
    .forEach((post) => {
      const pinnedGroup = !archive && post.pinned,
        group = pinnedGroup
          ? 'pinned'
          : (post.date || demoDate) + '-' + post.hour;
      if (previous !== group) {
        target.append(
          element(
            'div',
            'hour',
            pinnedGroup
              ? 'pinned'
              : ((post.date || demoDate) === demoDate
                  ? 'Today'
                  : dateLabel.format(new Date(post.date + 'T12:00:00'))) +
                  ' · ' +
                  time(post.hour),
          ),
        );
        previous = group;
      }
      const article = element(
        'article',
        'blurb-card' + (post.isOwn ? ' is-own' : ''),
      );
      const byline = authorLine(post),
        archived = !isLive(post) && !post.pinned,
        isPrivate = post.audience === 'private' || archived;
      byline.querySelector('.own-label')?.remove();
      const visibility = element(
        'span',
        'visibility-label' + (isPrivate ? ' is-private' : ''),
        post.audience === 'private'
          ? 'private'
          : archived
            ? 'only you'
            : 'public',
      );
      visibility.title = archived
        ? 'kept in your private journal'
        : isPrivate
          ? 'only you can see this'
          : 'shared with your friends';
      byline.append(visibility);
      article.append(byline);
      article.append(element('p', 'prose', post.body));
      article.append(blurbFooter(post, true));
      target.append(article);
      addBubbleOutline(article);
    });
}

// Friends rolodex
// Continuous position drives CSS transforms. Wrapped indices select cards
// without an end stop.
let feedItems = [],
  deckSlots = [],
  activeBlurb = 0,
  targetBlurb = 0,
  position = 0,
  deckFrame = 0,
  deckLastFrame = 0,
  deckVelocity = 0,
  deckSettling = false,
  deckHeight = 500,
  drag = null;
let wheelAmount = 0,
  wheelDirection = 0,
  wheelTimer;
const deck = $('feed-posts');
const nativeDeck = document.documentElement.dataset.feedScroll === 'native';
const deckPaintState = new WeakMap();
const deckPauseMs = 3000;
const deckPostsBeforePause = 3;
let deckPauseUntil = 0,
  deckBrowseCount = 0,
  deckPauseTimer,
  deckPauseAnimation,
  settledPost = null,
  settledIndex = 0;
const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const wrap = (index) =>
  feedItems.length
    ? ((index % feedItems.length) + feedItems.length) % feedItems.length
    : 0;
const ringDistance = (index, from) => {
  const count = feedItems.length;
  if (!count) return 0;
  return ((((index - from + count / 2) % count) + count) % count) - count / 2;
};

function finishDeckPause() {
  clearTimeout(deckPauseTimer);
  deckPauseUntil = 0;
  deckBrowseCount = 0;
  deck.classList.remove('is-paused');
  $('deck-pace').hidden = true;
  deckPauseAnimation?.cancel();
}
function deckIsPaused() {
  if (deckPauseUntil && performance.now() >= deckPauseUntil) finishDeckPause();
  return deckPauseUntil > performance.now();
}
function recordDeckArrival() {
  const post = feedItems[activeBlurb],
    paused = deckIsPaused();
  if (!post) return;
  if (settledPost && settledPost !== post) {
    deckBrowseCount += Math.max(
      1,
      Math.abs(ringDistance(activeBlurb, settledIndex)),
    );
  }
  if (deckBrowseCount >= deckPostsBeforePause && !paused) {
    deckPauseAnimation?.cancel();
    clearTimeout(deckPauseTimer);
    deckPauseUntil = performance.now() + deckPauseMs;
    if (nativeDeck) {
      nativePauseTop = nativeAnchorRow * nativeStride;
      deck.scrollTo({ top: nativePauseTop, behavior: 'instant' });
    }
    deck.classList.add('is-paused');
    $('deck-pace').hidden = false;
    if (!motionQuery.matches)
      deckPauseAnimation = $('deck-pace-ring').animate(
        [{ strokeDashoffset: '1' }, { strokeDashoffset: '0' }],
        { duration: deckPauseMs, easing: 'linear', fill: 'forwards' },
      );
    deckPauseTimer = setTimeout(finishDeckPause, deckPauseMs);
  }
  settledPost = post;
  settledIndex = activeBlurb;
}

// Native scrolling. The browser owns touch movement,
// momentum, and snapping; JS selects a card only when scrolling settles.
let nativeStride = 0,
  nativeScrollTimer,
  nativeTouching = false,
  nativeAnchorRow = 0,
  nativeRequestedRow = null,
  nativePauseTop = 0;
function holdNativePause() {
  if (!deckIsPaused()) return false;
  // A queued momentum/scrollend event may arrive after overflow was locked.
  // Keep the selected card and the existing deadline, rather than counting it.
  if (Math.abs(deck.scrollTop - nativePauseTop) > 0.5)
    deck.scrollTo({ top: nativePauseTop, behavior: 'instant' });
  return true;
}
function nativeScrollBounds() {
  const end = feedItems.length > 1 ? feedItems.length + 1 : 0;
  return [
    clamp(
      Math.min(nativeAnchorRow - 1, nativeRequestedRow ?? nativeAnchorRow),
      0,
      end,
    ),
    clamp(
      Math.max(nativeAnchorRow + 1, nativeRequestedRow ?? nativeAnchorRow),
      0,
      end,
    ),
  ];
}
function layoutNativeDeck() {
  if (!nativeDeck || !deckHeight || !feedItems.length) return;
  nativeStride = Math.max(120, deckHeight - 56) + 12;
  deck.style.setProperty('--native-card-height', nativeStride - 12 + 'px');
  nativeAnchorRow = activeBlurb + (feedItems.length > 1 ? 1 : 0);
  if (deckIsPaused()) nativePauseTop = nativeAnchorRow * nativeStride;
  deck.scrollTo({
    top: nativeAnchorRow * nativeStride,
    behavior: 'instant',
  });
}
function finishNativeScroll() {
  if (holdNativePause()) return;
  if (!nativeDeck || nativeTouching || !nativeStride || !feedItems.length)
    return;
  clearTimeout(nativeScrollTimer);
  const count = feedItems.length,
    offset = count > 1 ? 1 : 0,
    [low, high] = nativeScrollBounds(),
    row = clamp(Math.round(deck.scrollTop / nativeStride), low, high);
  if (Math.abs(deck.scrollTop - row * nativeStride) > 1)
    deck.scrollTo({ top: row * nativeStride, behavior: 'instant' });
  // The duplicate at each end allows a single swipe across the seam. Rebase
  // only after snapping, when its pixels match the corresponding real card.
  activeBlurb = wrap(row - offset);
  position = targetBlurb = activeBlurb;
  deckSettling = false;
  nativeRequestedRow = null;
  if (
    offset &&
    (row === 0 || row === count + 1) &&
    Math.abs(deck.scrollTop - row * nativeStride) < 1
  )
    layoutNativeDeck();
  announceBlurb();
  nativeAnchorRow = activeBlurb + offset;
  recordDeckArrival();
}
function queueNativeFinish() {
  if (holdNativePause()) return;
  if (nativeStride && feedItems.length > 1) {
    const [low, high] = nativeScrollBounds(),
      bounded = clamp(deck.scrollTop, low * nativeStride, high * nativeStride);
    if (Math.abs(bounded - deck.scrollTop) > 1)
      deck.scrollTo({ top: bounded, behavior: 'instant' });
  }
  clearTimeout(nativeScrollTimer);
  nativeScrollTimer = setTimeout(finishNativeScroll, 140);
}
function turnNativeTo(index) {
  if (deckIsPaused() || deckSettling) return;
  const count = feedItems.length,
    destination = wrap(index),
    direction = Math.sign(index - targetBlurb);
  let row = destination + (count > 1 ? 1 : 0);
  if (count > 1) {
    // Retargeting near the seam preserves the same visible card positions.
    if (direction < 0 && deck.scrollTop < nativeStride && row > 1)
      deck.scrollTo({
        top: deck.scrollTop + count * nativeStride,
        behavior: 'instant',
      });
    else if (
      direction > 0 &&
      deck.scrollTop > count * nativeStride &&
      row < count
    )
      deck.scrollTo({
        top: deck.scrollTop - count * nativeStride,
        behavior: 'instant',
      });
    if (
      direction < 0 &&
      destination === count - 1 &&
      deck.scrollTop <= nativeStride
    )
      row = 0;
    else if (
      direction > 0 &&
      destination === 0 &&
      deck.scrollTop >= count * nativeStride
    )
      row = count + 1;
  }
  targetBlurb = index;
  deckSettling = true;
  nativeRequestedRow = row;
  deck.scrollTo({
    top: row * nativeStride,
    behavior: motionQuery.matches ? 'instant' : 'smooth',
  });
  queueNativeFinish();
}
if (nativeDeck) {
  deck.addEventListener('scroll', queueNativeFinish, { passive: true });
  deck.addEventListener('scrollend', finishNativeScroll);
  deck.addEventListener(
    'touchstart',
    () => {
      nativeTouching = true;
    },
    { passive: true },
  );
  for (const type of ['touchend', 'touchcancel'])
    deck.addEventListener(
      type,
      (event) => {
        nativeTouching = event.touches.length > 0;
        if (!nativeTouching) queueNativeFinish();
      },
      { passive: true },
    );
}

// Fan cards behind the front card. Expose their outer ends, not a new top edge
// below.
// Paint only: keep DOM creation in renderFeed so scrolling does not rebuild
// cards.
function paintDeck() {
  if (nativeDeck) return;
  const halfHeight = Math.max(0, (deckHeight - 32) / 2),
    perspective = 1800,
    reduced = motionQuery.matches,
    front = Math.round(position);
  deckSlots.forEach((slot, index) => {
    const distance = ringDistance(index, position),
      extent = Math.abs(distance),
      state = deckPaintState.get(slot);
    const visible = reduced ? index === activeBlurb : extent < 1.4;
    if (state.visible !== visible) {
      slot.style.visibility = visible ? 'visible' : 'hidden';
      state.visible = visible;
    }
    const promoted = visible && !reduced;
    if (state.promoted !== promoted) {
      slot.style.willChange = promoted ? 'transform, opacity' : 'auto';
      state.promoted = promoted;
    }
    if (!visible) return;
    const angle = clamp(distance, -1.32, 1.32) * 65,
      radians = (angle * Math.PI) / 180;
    const sine = Math.abs(Math.sin(radians)),
      cosine = Math.cos(radians);
    const depth = halfHeight * sine + Math.abs(distance) * 20;
    const exposedEdge = Math.min(Math.abs(distance), 1) * 10;
    // Account for perspective so the lower card's bottom stays 10px below the front.
    const outerProjection =
      perspective / (perspective + depth + halfHeight * sine);
    const y =
        Math.sign(distance) *
        ((halfHeight + exposedEdge) / outerProjection - halfHeight * cosine),
      z = -depth;
    // Layer order changes only when the front card changes, not every frame.
    const layer = String(10 - Math.abs(ringDistance(index, front)));
    if (state.layer !== layer) {
      slot.style.zIndex = layer;
      state.layer = layer;
    }
    slot.style.transform = reduced
      ? 'none'
      : `translate3d(0,${y}px,${z}px) rotateX(${-angle}deg)`;
    slot.style.opacity = reduced
      ? '1'
      : String(clamp((1.4 - extent) / 0.2, 0, 1));
    // Fade one content layer; avoid changing an SVG clip-path while dragging.
    state.content.style.opacity = reduced
      ? '1'
      : String(clamp((1 - extent) * 2, 0, 1));
  });
}
function stopMotion() {
  clearTimeout(nativeScrollTimer);
  if (nativeDeck && deckSettling)
    deck.scrollTo({ top: deck.scrollTop, behavior: 'instant' });
  cancelAnimationFrame(deckFrame);
  deckFrame = 0;
  deckSettling = false;
  deckVelocity = 0;
  clearTimeout(wheelTimer);
  wheelAmount = 0;
  wheelDirection = 0;
}
function finishTurn() {
  deckSettling = false;
  deckVelocity = 0;
  // Rebase only at rest; the circular transforms remain identical across the seam.
  position = activeBlurb = targetBlurb = wrap(targetBlurb);
  if (nativeDeck) layoutNativeDeck();
  paintDeck();
  announceBlurb();
  recordDeckArrival();
}
function announceBlurb() {
  if (!feedItems.length) {
    $('deck-position').textContent = '';
    $('deck-hint').textContent = '';
    return;
  }
  $('deck-position').textContent = activeBlurb + 1 + ' of ' + feedItems.length;
  $('deck-hint').textContent = '';
  deckSlots.forEach((slot, index) => {
    const active = index === activeBlurb;
    if (!active && slot.contains(document.activeElement))
      deck.focus({ preventScroll: true });
    slot.setAttribute('aria-hidden', String(!active));
    slot.inert = !active;
    slot.style.pointerEvents = active ? 'auto' : 'none';
    slot.querySelector('.card-reading').tabIndex = active ? 0 : -1;
  });
}
function renderFeed(posts) {
  const current = feedItems[activeBlurb];
  stopMotion();
  drag = null;
  deck.classList.remove('is-dragging');
  feedItems = posts
    .filter((post) => post.audience !== 'private' && isLive(post))
    .sort(newestFirst);
  activeBlurb = Math.max(0, feedItems.indexOf(current));
  targetBlurb = activeBlurb;
  position = activeBlurb;
  clearBubbles(deck);
  feedItems.forEach((post, index) => {
    const slot = element('div', 'deck-slot');
    slot.setAttribute('role', 'group');
    slot.setAttribute(
      'aria-label',
      `blurb ${index + 1} of ${feedItems.length} by ${identity(post).name}`,
    );
    const card = element(
      'article',
      'blurb-card deck-card' + (post.isOwn ? ' is-own' : ''),
    );
    const content = element('div', 'deck-content');
    content.append(authorLine(post));
    const reading = element('div', 'card-reading');
    reading.setAttribute('role', 'button');
    reading.setAttribute('aria-haspopup', 'dialog');
    reading.setAttribute(
      'aria-label',
      'open blurb and replies by ' + identity(post).name,
    );
    reading.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        event.stopPropagation();
        openRead(post, reading);
      }
    });
    reading.addEventListener('click', (event) => {
      if (nativeDeck || deckIsPaused() || event.detail === 0)
        openRead(post, reading);
    });
    reading.append(element('p', 'prose', post.body));
    content.append(reading, blurbFooter(post));
    card.append(content);
    slot.append(card);
    deck.append(slot);
    deckPaintState.set(slot, {
      content,
      visible: null,
      promoted: false,
      layer: null,
    });
    addBubbleOutline(card);
  });
  deckSlots = [...deck.children];
  if (nativeDeck && deckSlots.length > 1) {
    for (const [source, prepend] of [
      [deckSlots.at(-1), true],
      [deckSlots[0], false],
    ]) {
      const copy = source.cloneNode(true);
      copy.classList.add('native-duplicate');
      copy.setAttribute('aria-hidden', 'true');
      copy.inert = true;
      if (prepend) deck.prepend(copy);
      else deck.append(copy);
      bubbleObserver.observe(copy.querySelector('.deck-card'));
    }
  }
  if (!feedItems.length)
    deck.append(
      element(
        'p',
        'feed-empty',
        'a little quiet here.\nroom for a new little moment.',
      ),
    );
  paintDeck();
  if (nativeDeck) layoutNativeDeck();
  announceBlurb();
  recordDeckArrival();
}
// One frame loop serves touch, wheel, and keyboard. A critically damped settle
// preserves release velocity without adding a bounce or restarting an easing.
function animateDeck(now) {
  deckFrame = 0;
  if (deckSettling) {
    const dt = Math.min((now - deckLastFrame) / 1000, 0.064),
      frequency = 22,
      offset = position - targetBlurb,
      momentum = deckVelocity + frequency * offset,
      decay = Math.exp(-frequency * dt);
    position = targetBlurb + (offset + momentum * dt) * decay;
    deckVelocity = (deckVelocity - frequency * momentum * dt) * decay;
  }
  deckLastFrame = now;
  const current = wrap(Math.round(position));
  if (current !== activeBlurb) {
    activeBlurb = current;
    announceBlurb();
  }
  if (
    deckSettling &&
    Math.abs(targetBlurb - position) < 0.001 &&
    Math.abs(deckVelocity) < 0.015
  ) {
    finishTurn();
    return;
  }
  paintDeck();
  if (deckSettling) deckFrame = requestAnimationFrame(animateDeck);
}
function queueDeckFrame() {
  if (deckFrame) return;
  deckLastFrame = performance.now();
  deckFrame = requestAnimationFrame(animateDeck);
}
function settleDeck(index, velocity = deckVelocity) {
  if (!feedItems.length) return;
  if (deckIsPaused()) return;
  if (nativeDeck) {
    turnNativeTo(index);
    return;
  }
  targetBlurb = index;
  deckVelocity = clamp(velocity, -12, 12);
  if (motionQuery.matches) {
    stopMotion();
    finishTurn();
    return;
  }
  deckSettling = true;
  queueDeckFrame();
}
function turnTo(index) {
  if (deckIsPaused() || deckSettling) return;
  clearTimeout(wheelTimer);
  wheelAmount = 0;
  wheelDirection = 0;
  settleDeck(index);
}
function canReadMore(reading, direction) {
  return (
    reading &&
    reading.scrollHeight > reading.clientHeight + 1 &&
    (direction > 0
      ? reading.scrollTop + reading.clientHeight < reading.scrollHeight - 1
      : reading.scrollTop > 1)
  );
}
deck.addEventListener(
  'wheel',
  (event) => {
    if (deckIsPaused() || (!nativeDeck && deckSettling)) {
      if (
        !event.ctrlKey &&
        Math.abs(event.deltaY) >= Math.abs(event.deltaX) &&
        !canReadMore(
          event.target.closest('.card-reading'),
          Math.sign(event.deltaY),
        )
      )
        event.preventDefault();
      return;
    }
    if (nativeDeck) return;
    if (
      !feedItems.length ||
      drag ||
      event.ctrlKey ||
      Math.abs(event.deltaX) > Math.abs(event.deltaY) ||
      !event.deltaY
    )
      return;
    const direction = Math.sign(event.deltaY),
      reading = event.target.closest('.card-reading');
    if (!deckSettling && canReadMore(reading, direction)) return;
    event.preventDefault();
    if (direction !== wheelDirection) {
      wheelAmount = 0;
      if (wheelDirection) {
        targetBlurb = Math.round(position);
      }
      wheelDirection = direction;
    }
    clearTimeout(wheelTimer);
    wheelTimer = setTimeout(() => {
      wheelAmount = 0;
    }, 180);
    wheelAmount +=
      Math.abs(event.deltaY) *
      (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? deckHeight : 1);
    const steps = Math.floor(wheelAmount / 100);
    if (!steps) return;
    wheelAmount %= 100;
    // One accepted wheel movement reveals one blurb, followed by a reading pause.
    targetBlurb = Math.round(position) + direction;
    settleDeck(targetBlurb);
  },
  { passive: false },
);
deck.addEventListener('pointerdown', (event) => {
  if (nativeDeck) return;
  if (
    !feedItems.length ||
    !event.isPrimary ||
    event.button !== 0 ||
    event.target.closest('a,button,input')
  )
    return;
  if (
    (deckIsPaused() || deckSettling) &&
    !canReadMore(event.target.closest('.card-reading'), 1) &&
    !canReadMore(event.target.closest('.card-reading'), -1)
  )
    return;
  stopMotion();
  targetBlurb = Math.round(position);
  activeBlurb = wrap(targetBlurb);
  announceBlurb();
  const reading = event.target.closest('.card-reading');
  drag = {
    id: event.pointerId,
    startY: event.clientY,
    startX: event.clientX,
    startedAt: event.timeStamp,
    lastY: event.clientY,
    lastAt: event.timeStamp,
    velocity: 0,
    position,
    index: targetBlurb,
    reading,
    opener:
      reading ||
      event.target.closest('.deck-card')?.querySelector('.card-reading'),
    scrollTop: reading?.scrollTop || 0,
    mode: null,
  };
  deck.setPointerCapture(event.pointerId);
});
deck.addEventListener('pointermove', (event) => {
  if (!drag || drag.id !== event.pointerId) return;
  const delta = drag.startY - event.clientY,
    now = event.timeStamp,
    elapsed = Math.max(1, now - drag.lastAt),
    sample = (drag.lastY - event.clientY) / elapsed;
  // A time-based low pass keeps a noisy final touch sample from flinging a card.
  drag.velocity += (sample - drag.velocity) * (1 - Math.exp(-elapsed / 32));
  drag.lastY = event.clientY;
  drag.lastAt = now;
  if (!drag.mode && Math.abs(delta) > 6) {
    drag.mode = canReadMore(drag.reading, Math.sign(delta))
      ? 'reading'
      : deckIsPaused()
        ? 'paused'
        : 'deck';
    deck.classList.add('is-dragging');
  }
  if (drag.mode === 'reading') {
    drag.reading.scrollTop = drag.scrollTop + delta;
    return;
  }
  if (drag.mode !== 'deck' || motionQuery.matches) return;
  position =
    drag.position + clamp(delta / Math.max(180, deckHeight * 0.65), -1, 1);
  queueDeckFrame();
});
function finishDrag(event, cancelled = false) {
  if (!drag || drag.id !== event.pointerId) return;
  const state = drag;
  drag = null;
  deck.classList.remove('is-dragging');
  const delta = state.startY - state.lastY;
  const velocity =
    !cancelled && event.timeStamp - state.lastAt < 100
      ? (state.velocity * 1000) / Math.max(180, deckHeight * 0.65)
      : 0;
  const tap =
    !cancelled &&
    !state.mode &&
    Math.abs(delta) < 6 &&
    Math.abs(event.clientX - state.startX) < 8 &&
    event.timeStamp - state.startedAt < 500 &&
    state.opener;
  if (deck.hasPointerCapture(event.pointerId))
    deck.releasePointerCapture(event.pointerId);
  if (tap) {
    openRead(feedItems[wrap(state.index)], state.opener);
    return;
  }
  let destination = state.index;
  if (!cancelled && state.mode === 'deck') {
    destination = Math.round(position + clamp(velocity * 0.14, -0.75, 0.75));
    if (
      destination === state.index &&
      Math.abs(delta) > 60 &&
      (Math.abs(velocity) < 0.25 || Math.sign(velocity) === Math.sign(delta))
    )
      destination += Math.sign(delta);
    // Coast at most one extra card; repeated gestures interrupt immediately.
    destination = clamp(destination, state.index - 1, state.index + 1);
  }
  settleDeck(destination, state.mode === 'deck' ? velocity : 0);
}
deck.addEventListener('pointerup', (event) => finishDrag(event));
deck.addEventListener('pointercancel', (event) => finishDrag(event, true));
deck.addEventListener('lostpointercapture', (event) => finishDrag(event, true));
deck.addEventListener('keydown', (event) => {
  if (event.target.closest('button,a,input,textarea')) return;
  // Long blurbs keep native text scrolling; focus the deck to turn cards.
  if (
    event.target !== event.currentTarget &&
    event.target.scrollHeight > event.target.clientHeight
  )
    return;
  const directions = {
    ArrowDown: 1,
    PageDown: 1,
    ' ': event.shiftKey ? -1 : 1,
    ArrowUp: -1,
    PageUp: -1,
  };
  if (event.key in directions) {
    event.preventDefault();
    turnTo(targetBlurb + directions[event.key]);
  }
  if (event.key === 'Home' || event.key === 'End') {
    event.preventDefault();
    const destination = event.key === 'Home' ? 0 : feedItems.length - 1;
    turnTo(targetBlurb + ringDistance(destination, targetBlurb));
  }
});
new ResizeObserver((entries) => {
  const height = entries[0].borderBoxSize?.[0]?.blockSize || deck.clientHeight;
  if (height) {
    deckHeight = height;
    if (nativeDeck) layoutNativeDeck();
    paintDeck();
  }
}).observe(deck);
motionQuery.addEventListener('change', () => {
  if (motionQuery.matches) deckPauseAnimation?.cancel();
  stopMotion();
  finishTurn();
  finishJournalTransition();
  stopPeopleScroll();
});

// View navigation and journal fades
// setView controls visible sections and the header; scroll position controls
// the edge masks.
function updateJournalFade() {
  for (const journal of [$('journal'), $('archive')]) {
    if (journal.hidden || !journal.clientHeight) continue;
    const remaining = Math.max(
      0,
      journal.scrollHeight - journal.clientHeight - journal.scrollTop,
    );
    journal.style.setProperty(
      '--fade-top',
      Math.min(18, Math.max(0, journal.scrollTop)) + 'px',
    );
    journal.style.setProperty('--fade-bottom', Math.min(44, remaining) + 'px');
  }
}
const journalResize = new ResizeObserver(updateJournalFade);
[
  $('journal'),
  $('discover-people'),
  $('journal-posts'),
  $('journal-liked-posts'),
  $('journal-tagged-posts'),
  $('journal-private-posts'),
  $('archive'),
  $('archive-posts'),
].forEach((panel) => journalResize.observe(panel));
document.addEventListener(
  'scroll',
  (event) => {
    const panel = event.target;
    if (panel === $('journal') || panel === $('archive')) updateJournalFade();
  },
  true,
);
function setView(name, focus = true) {
  if (name !== 'friends') {
    const pointerId = drag?.id;
    drag = null;
    if (pointerId !== undefined && deck.hasPointerCapture(pointerId))
      deck.releasePointerCapture(pointerId);
    deck.classList.remove('is-dragging');
    stopMotion();
    targetBlurb = Math.round(position);
    finishTurn();
  }
  if (name !== 'journal') stopPeopleScroll();
  if (!$('person-viewer').hidden) closePerson();
  hideLikesPreview();
  if (!$('likes-viewer').hidden) closeLikes();
  finishJournalTransition();
  closeAudience(false);
  closeTagPicker(false);
  document.querySelector('.phone').dataset.view = name;
  document
    .querySelectorAll('.view')
    .forEach((el) => (el.hidden = el.id !== name));
  const tab = ['archive', 'profile-edit', 'settings'].includes(name)
    ? 'journal'
    : name;
  const navigation = document.querySelector('.bottom-nav');
  const tabIndex = ['friends', 'explore', 'journal'].indexOf(tab);
  navigation.style.setProperty('--nav-selected', tabIndex < 0 ? '0' : '1');
  if (tabIndex >= 0) navigation.style.setProperty('--nav-index', tabIndex);
  document.querySelectorAll('[data-view]').forEach((button) => {
    if (button.dataset.view === tab)
      button.setAttribute('aria-current', 'page');
    else button.removeAttribute('aria-current');
  });
  $('activity-toggle').setAttribute(
    'aria-expanded',
    String(name === 'activity'),
  );
  if (name === 'journal' || name === 'archive') updateJournalFade();
  if (name === 'journal') renderJournalCollections();
  if (name === 'explore') renderExplore();
  if (focus) $(name + '-title').focus({ preventScroll: true });
}
$('open-settings').addEventListener('click', () => setView('settings'));
$('open-profile').addEventListener('click', () => {
  setView('journal');
  $('journal').scrollTop = 0;
});
$('settings-edit-profile').addEventListener('click', () =>
  $('edit-profile').click(),
);

// Activity notifications
// Visible likes become read after leaving activity; requests animate before
// removal.
function updateActivityBadge() {
  const likes = activityLikes.filter((item) => !item.seen).length,
    requests = friendRequests.filter(
      (person) => person.status === 'pending',
    ).length,
    total = likes + requests;
  $('activity-badge').textContent = total;
  $('activity-badge').hidden = total === 0;
  $('activity-toggle').setAttribute(
    'aria-label',
    'activity, ' +
      likes +
      ' new ' +
      (likes === 1 ? 'like' : 'likes') +
      ' and ' +
      requests +
      ' friend ' +
      (requests === 1 ? 'request' : 'requests'),
  );
}
const activityRows = new WeakMap();
function markLikeSeen(button, item) {
  // Record the view now, but keep new likes emphasized until the next visit.
  item.seen = true;
  button.setAttribute(
    'aria-label',
    item.name + ' liked your ' + item.kind + ', seen. ' + item.post.body,
  );
  updateActivityBadge();
}
const activityObserver = new IntersectionObserver(
  (entries) => {
    entries.forEach(({ target, isIntersecting, intersectionRatio }) => {
      const item = activityRows.get(target);
      if (
        !item ||
        item.seen ||
        !isIntersecting ||
        intersectionRatio <= 0 ||
        $('activity').hidden
      )
        return;
      markLikeSeen(target, item);
      activityObserver.unobserve(target);
    });
  },
  { root: $('activity'), threshold: [0, 0.01] },
);
async function resolveRequest(person, action, card) {
  if (person.status !== 'pending') return;
  person.status = action === 'accept' ? 'accepted' : 'dismissed';
  const hadFocus = card.contains(document.activeElement);
  card.querySelectorAll('button').forEach((button) => (button.disabled = true));
  if (action === 'accept') person.followsYou = true;
  $('activity-status').textContent =
    action === 'accept'
      ? person.name + ' now follows you.'
      : 'request set aside.';
  syncRelationships();
  updateActivityBadge();
  if (action === 'accept') {
    const actions = card.querySelector('.request-actions'),
      follow = createFollowButton(person);
    actions.replaceChildren(follow);
    card.classList.add('is-accepted');
    if (!motionQuery.matches)
      actions.animate(
        [
          { opacity: 0, transform: 'translateY(3px)' },
          { opacity: 1, transform: 'translateY(0)' },
        ],
        { duration: 220, easing: 'ease-out' },
      );
    if (hadFocus && !$('activity').hidden)
      follow.focus({ preventScroll: true });
    return;
  }
  if (hadFocus)
    (
      [...$('request-list').querySelectorAll('button:not(:disabled)')][0] ||
      $('activity-title')
    ).focus({ preventScroll: true });
  if (!motionQuery.matches) {
    const height = card.getBoundingClientRect().height;
    const animation = card.animate(
      [
        {
          height: height + 'px',
          paddingTop: '8px',
          paddingBottom: '8px',
          marginBottom: '8px',
          opacity: 1,
          transform: 'translateX(0)',
        },
        {
          height: height + 'px',
          paddingTop: '8px',
          paddingBottom: '8px',
          marginBottom: '8px',
          opacity: 0,
          transform: 'translateX(12px)',
          offset: 0.45,
        },
        {
          height: '0px',
          paddingTop: '0px',
          paddingBottom: '0px',
          marginBottom: '0px',
          opacity: 0,
          transform: 'translateX(12px)',
        },
      ],
      { duration: 340, easing: 'cubic-bezier(.22,1,.36,1)', fill: 'forwards' },
    );
    try {
      await animation.finished;
    } catch {}
  }
  // A reopened panel owns new rows; an old animation must not change them.
  if (!card.isConnected) return;
  card.remove();
  if (!$('request-list').children.length)
    $('request-list').append(
      element('p', 'activity-empty', 'no friend requests right now.'),
    );
}
function renderActivity() {
  activityObserver.disconnect();
  $('request-list').replaceChildren();
  const pending = friendRequests.filter(
    (person) => person.status === 'pending' || person.status === 'accepted',
  );
  if (!pending.length)
    $('request-list').append(
      element('p', 'activity-empty', 'no friend requests right now.'),
    );
  pending.forEach((person) => {
    const card = element(
        'div',
        'request-card' + (person.status === 'accepted' ? ' is-accepted' : ''),
      ),
      line = personIdentity(person);
    const actions = element('div', 'request-actions');
    if (person.status === 'accepted')
      actions.append(createFollowButton(person));
    else
      for (const action of ['accept', 'dismiss']) {
        const label = action === 'accept' ? 'accept' : 'delete';
        const button = element('button', 'request-' + action, label);
        button.type = 'button';
        button.setAttribute(
          'aria-label',
          label + ' friend request from ' + person.name,
        );
        button.addEventListener('click', () =>
          resolveRequest(person, action, card),
        );
        actions.append(button);
      }
    card.append(line, actions);
    $('request-list').append(card);
  });
  $('activity-likes').replaceChildren();
  if (!activityLikes.length)
    $('activity-likes').append(
      element('p', 'activity-empty', 'a little quiet here.'),
    );
  activityLikes.forEach((item) => {
    const button = element(
      'button',
      'activity-like' + (item.seen ? ' is-seen' : ''),
    );
    button.type = 'button';
    button.setAttribute(
      'aria-label',
      item.name +
        ' liked your ' +
        item.kind +
        ', ' +
        (item.seen ? 'seen' : 'new') +
        '. ' +
        item.post.body,
    );
    button.append(
      element('strong', '', item.name),
      document.createTextNode(' liked your ' + item.kind),
    );
    button.append(
      element(
        'p',
        '',
        item.post.body.length > 90
          ? item.post.body.slice(0, 87) + '…'
          : item.post.body,
      ),
    );
    button.addEventListener('click', () => {
      markLikeSeen(button, item);
      if (item.kind === 'photo') {
        openPhoto(item.post, button);
        return;
      }
      renderJournal();
      const destination =
        isLive(item.post) || item.post.pinned ? 'journal' : 'archive';
      if (destination === 'journal') selectJournalTab('feed');
      setView(destination, false);
      const pin = [...$(destination).querySelectorAll('.pin-button')].find(
          (other) => pinPosts.get(other) === item.post,
        ),
        card = pin?.closest('article');
      if (card) {
        card.tabIndex = -1;
        card.scrollIntoView({ block: 'center' });
        card.focus({ preventScroll: true });
      } else $(destination + '-title').focus({ preventScroll: true });
    });
    $('activity-likes').append(button);
    activityRows.set(button, item);
    if (!item.seen) activityObserver.observe(button);
  });
  updateActivityBadge();
}
function closeActivity() {
  setView(activityReturnView, false);
  $('activity-toggle').focus({ preventScroll: true });
}
$('activity-toggle').addEventListener('click', () => {
  const current = document.querySelector('.view:not([hidden])').id;
  if (current === 'activity') {
    closeActivity();
    return;
  }
  activityReturnView = current;
  $('activity-status').textContent = '';
  renderActivity();
  setView('activity');
  $('activity').scrollTop = 0;
});
$('activity').addEventListener('keydown', (event) => {
  if (event.key === 'Escape') {
    event.preventDefault();
    closeActivity();
  }
});
$('view-archive').addEventListener('click', () => {
  renderJournal();
  setView('archive');
  $('archive').scrollTop = 0;
});
$('archive-back').addEventListener('click', () => {
  setView('journal', false);
  $('view-archive').focus({ preventScroll: true });
});
$('edit-profile').addEventListener('click', () => {
  $('profile-name-input').value = profile.name;
  $('profile-username-input').value = profile.username;
  $('profile-bio-input').value = profile.bio;
  $('profile-status').textContent = '';
  $('profile-form')
    .querySelectorAll('[aria-invalid]')
    .forEach((field) => field.removeAttribute('aria-invalid'));
  setView('profile-edit');
  $('profile-edit').scrollTop = 0;
});
function cancelProfileEdit() {
  setView('journal', false);
  $('edit-profile').focus({ preventScroll: true });
}
$('profile-cancel').addEventListener('click', cancelProfileEdit);
$('profile-edit').addEventListener('keydown', (event) => {
  if (event.key === 'Escape') {
    event.preventDefault();
    cancelProfileEdit();
  }
});
$('profile-form').addEventListener('input', (event) => {
  $('profile-status').textContent = '';
  event.target.removeAttribute('aria-invalid');
});
$('profile-form').addEventListener('submit', (event) => {
  event.preventDefault();
  const name = $('profile-name-input')
      .value.trim()
      .replace(/\s+/g, ' ')
      .toLowerCase(),
    username = $('profile-username-input')
      .value.trim()
      .replace(/^@/, '')
      .toLowerCase(),
    bio = $('profile-bio-input').value.trim().toLowerCase();
  function invalid(field, message) {
    $('profile-status').textContent = message;
    $(field).setAttribute('aria-invalid', 'true');
    $(field).focus();
  }
  if (!name || name.length > 50) {
    invalid('profile-name-input', 'add your name, up to 50 characters.');
    return;
  }
  if (!/^[a-z0-9][a-z0-9._]{2,23}$/.test(username)) {
    invalid(
      'profile-username-input',
      'use 3–24 letters, numbers, dots or underscores. start with a letter or number.',
    );
    return;
  }
  if (reservedUsernames.has(username)) {
    invalid(
      'profile-username-input',
      'that username is already used in this demo. try another.',
    );
    return;
  }
  if (bio.length > 160) {
    invalid('profile-bio-input', 'keep your bio under 160 characters.');
    return;
  }
  Object.assign(profile, { name, username, bio });
  ownPosts.forEach((post) => {
    post.name = name;
    post.username = username;
  });
  refresh();
  setView('journal');
  $('journal').scrollTop = 0;
  $('profile-pin-status').textContent = 'profile updated.';
});

// Photo attachment and viewer
// Owns local object URLs, image loading, the hourly photo limit, and the
// independent photo heart.
let draftPhoto = null,
  photoLoading = false,
  photoRequest = 0,
  viewedPost = null,
  photoOpener = null,
  viewerFromFeed = false;
const photoHour = () => Math.floor(demoMoment().date.getTime() / hourMs);
function updateDraftPhoto() {
  $('photo-field').hidden = !draftPhoto;
  if (draftPhoto) $('photo-preview').src = draftPhoto;
  else $('photo-preview').removeAttribute('src');
  $('add-photo').setAttribute('aria-pressed', String(!!draftPhoto));
  $('add-photo').querySelector('span').textContent = photoLoading
    ? 'adding…'
    : draftPhoto
      ? 'change photo'
      : 'photo';
}
function clearDraftPhoto(release = true) {
  photoRequest++;
  photoLoading = false;
  if (release && draftPhoto) URL.revokeObjectURL(draftPhoto);
  draftPhoto = null;
  $('entry-photo').value = '';
  updateDraftPhoto();
}
let photoLoadTimeout;
function finishPhotoLoad(failed = false) {
  clearTimeout(photoLoadTimeout);
  if ($('photo-viewer').hidden) return;
  $('viewer-image').setAttribute('aria-busy', 'false');
  $('photo-load-status').hidden = !failed;
  $('photo-load-status').classList.toggle('is-error', failed);
  $('photo-load-message').textContent = failed
    ? 'this photo couldn’t load. close it and try again.'
    : '';
  $('viewer-image').classList.toggle('is-loading', failed);
}
$('viewer-image').addEventListener('load', () => finishPhotoLoad());
$('viewer-image').addEventListener('error', () => finishPhotoLoad(true));
function openPhoto(post, opener) {
  if (!post.photo || (!post.isOwn && !isLive(post))) return;
  stopMotion();
  position = targetBlurb = activeBlurb;
  paintDeck();
  closeAudience(false);
  viewedPost = post;
  photoOpener = opener;
  viewerFromFeed = !!opener.closest('#feed-posts');
  $('viewer-title').textContent = identity(post).name;
  $('viewer-username').textContent = '@' + identity(post).username;
  let tags = $('viewer-tags');
  if (!tags) {
    tags = element('p');
    tags.id = 'viewer-tags';
    $('viewer-title').parentElement.append(tags);
  }
  tags.textContent =
    post.audience !== 'private' && post.tags?.length
      ? 'with ' + post.tags.map((person) => '@' + person.username).join(' · ')
      : '';
  tags.hidden = !tags.textContent;
  $('viewer-caption').textContent = post.body;
  $('viewer-blurb').classList.toggle('is-own', !!post.isOwn);
  if (!$('viewer-blurb').querySelector('.bubble-outline'))
    addBubbleOutline($('viewer-blurb'));
  clearTimeout(photoLoadTimeout);
  $('photo-load-status').hidden = false;
  $('photo-load-status').classList.remove('is-error');
  $('photo-load-message').textContent = 'loading photo…';
  $('viewer-image').classList.add('is-loading');
  $('viewer-image').setAttribute('aria-busy', 'true');
  $('viewer-image').src = post.photo;
  $('viewer-image').alt = post.photoAlt || 'photo from ' + identity(post).name;
  const heart = createLikeButton(post, 'photo');
  heart.id = 'viewer-like';
  $('viewer-reaction').replaceChildren(heart);
  $('photo-viewer').hidden = false;
  if ($('viewer-image').complete)
    finishPhotoLoad(!$('viewer-image').naturalWidth);
  else photoLoadTimeout = window.setTimeout(() => finishPhotoLoad(true), 15000);
  syncOverlays();
  $('photo-viewer').focus({ preventScroll: true });
}
function closePhoto() {
  clearTimeout(photoLoadTimeout);
  const collectionPost = photoOpener?.closest(
    '#journal-liked-posts,#journal-tagged-posts',
  )
    ? viewedPost
    : null;
  $('photo-viewer').hidden = true;
  $('viewer-image').removeAttribute('src');
  viewedPost = null;
  syncOverlays();
  if (collectionPost) {
    renderJournalCollections();
    focusJournalCollection(collectionPost, 'photo');
  } else if (photoOpener?.isConnected)
    photoOpener.focus({ preventScroll: true });
  else
    document
      .querySelector('.view:not([hidden]) h1')
      .focus({ preventScroll: true });
  photoOpener = null;
}
$('close-photo').addEventListener('click', closePhoto);
$('viewer-image').addEventListener('click', closePhoto);
$('photo-viewer').addEventListener('click', (event) => {
  if (event.target === $('photo-viewer')) closePhoto();
});
$('photo-viewer').addEventListener('keydown', (event) => {
  if (event.key === 'Escape') {
    event.preventDefault();
    closePhoto();
  }
  if (event.key === 'Tab') {
    event.preventDefault();
    const controls = [$('viewer-like'), $('close-photo')],
      index = controls.indexOf(document.activeElement);
    controls[
      index < 0
        ? event.shiftKey
          ? 1
          : 0
        : (index + (event.shiftKey ? -1 : 1) + controls.length) %
          controls.length
    ].focus();
  }
});
$('add-photo').addEventListener('click', () => {
  if (usedPhotoHours.has(photoHour())) {
    composeError('let this one be words. your photo already has its moment.');
    return;
  }
  $('entry-photo').click();
});
$('remove-photo').addEventListener('click', () => {
  clearDraftPhoto();
  clearComposeError();
  updateComposer();
  $('add-photo').focus();
});
$('entry-photo').addEventListener('change', async () => {
  const file = $('entry-photo').files[0];
  $('entry-photo').value = '';
  if (!file) return;
  clearComposeError();
  if (usedPhotoHours.has(photoHour())) {
    composeError('let this one be words. your photo already has its moment.');
    return;
  }
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
    composeError('try a jpg, png or webp photo.');
    return;
  }
  if (file.size > 15 * 1024 * 1024) {
    composeError('a smaller photo, please. under 15 mb works.');
    return;
  }
  const request = ++photoRequest;
  photoLoading = true;
  updateDraftPhoto();
  updateComposer();
  let bitmap;
  try {
    bitmap = await createImageBitmap(file);
    if (bitmap.width * bitmap.height > 40 * 1000 * 1000)
      throw new Error('large image');
    const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height)),
      canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const context = canvas.getContext('2d');
    context.fillStyle = '#fff';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    // Re-encode a still image so the prototype keeps no source metadata or animation.
    const blob = await new Promise((resolve) =>
      canvas.toBlob(resolve, 'image/jpeg', 0.85),
    );
    if (!blob) throw new Error('image conversion');
    if (request !== photoRequest) return;
    if (draftPhoto) URL.revokeObjectURL(draftPhoto);
    draftPhoto = URL.createObjectURL(blob);
  } catch {
    if (request === photoRequest)
      composeError('couldn’t open that photo. try a smaller jpg, png or webp.');
  } finally {
    bitmap?.close();
    if (request === photoRequest) {
      photoLoading = false;
      updateDraftPhoto();
      updateComposer();
    }
  }
});

// Friend tagging
// Only mutual friends can be tagged; choosing a private audience clears the
// tags.
const draftTags = new Set();
const canTag = (person) =>
  people.includes(person) &&
  person.followsYou &&
  person.following === 'following';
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

// Compose audience and send state
// Controls the audience picker, validation, sending state, and success screen.
let sending = false,
  lastSentPost = null;
const audienceOptions = [...document.querySelectorAll('[data-audience]')];
function closeAudience(restoreFocus = true) {
  if ($('audience-menu').hidden) return;
  $('audience-menu').hidden = true;
  $('audience-toggle').setAttribute('aria-expanded', 'false');
  if (restoreFocus) $('audience-toggle').focus({ preventScroll: true });
}
function openAudience(index) {
  if (sending) return;
  closeTagPicker(false);
  $('audience-menu').hidden = false;
  $('audience-toggle').setAttribute('aria-expanded', 'true');
  const selected = audienceOptions.findIndex(
    (option) => option.dataset.audience === $('entry-audience').value,
  );
  audienceOptions[index ?? Math.max(0, selected)].focus({
    preventScroll: true,
  });
}
$('audience-toggle').addEventListener('click', () => {
  $('audience-menu').hidden ? openAudience() : closeAudience();
});
$('audience-toggle').addEventListener('keydown', (event) => {
  if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
    event.preventDefault();
    openAudience(event.key === 'ArrowDown' ? 0 : audienceOptions.length - 1);
  }
});
audienceOptions.forEach((option) =>
  option.addEventListener('click', () => {
    $('entry-audience').value = option.dataset.audience;
    updateComposer();
    closeAudience();
  }),
);
$('audience-menu').addEventListener('keydown', (event) => {
  const index = audienceOptions.indexOf(document.activeElement);
  if (event.key === 'Escape') {
    event.preventDefault();
    event.stopPropagation();
    closeAudience();
  } else if (event.key === 'Tab') {
    closeAudience();
  } else if (['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) {
    event.preventDefault();
    const next =
      event.key === 'Home'
        ? 0
        : event.key === 'End'
          ? audienceOptions.length - 1
          : (index +
              (event.key === 'ArrowDown' ? 1 : -1) +
              audienceOptions.length) %
            audienceOptions.length;
    audienceOptions[next].focus();
  }
});
document.addEventListener('pointerdown', (event) => {
  if (!$('audience-picker').contains(event.target)) closeAudience(false);
});
$('audience-picker').addEventListener('focusout', (event) => {
  if (!$('audience-picker').contains(event.relatedTarget)) closeAudience(false);
});
const blurbCharacterLimit = 140;
$('entry-body').maxLength = blurbCharacterLimit;
function updateCharacterMeter() {
  const value = $('entry-body').value,
    count = Math.max(value.length, value.trim().toLowerCase().length),
    remaining = blurbCharacterLimit - count,
    meter = $('character-meter');
  meter.dataset.state =
    remaining <= 0 ? 'full' : remaining <= 20 ? 'near' : 'normal';
  meter.setAttribute(
    'aria-valuenow',
    String(Math.min(count, blurbCharacterLimit)),
  );
  meter.setAttribute(
    'aria-valuetext',
    remaining >= 0
      ? remaining + ' characters remaining'
      : -remaining + ' characters over the limit',
  );
  $('character-status').textContent = meter.getAttribute('aria-valuetext');
  $('characters-remaining').textContent = String(remaining);
  $('character-ring').style.strokeDashoffset = String(
    1 - Math.min(count / blurbCharacterLimit, 1),
  );
  if (remaining < 0) $('entry-body').setAttribute('aria-invalid', 'true');
  return count;
}
function updateComposer() {
  const used = usedSlots.has(demoMoment().slot),
    isPrivate = $('entry-audience').value === 'private',
    count = updateCharacterMeter();
  $('write-window-title').textContent = used
    ? 'a little piece of your day, kept.'
    : 'a tiny thought is plenty.';
  $('composer').hidden = used && !sending;
  $('note-sent').hidden = !used || sending;
  $('publish').disabled =
    sending ||
    photoLoading ||
    used ||
    count > blurbCharacterLimit ||
    !$('entry-body').value.trim();
  $('publish-label').textContent = sending
    ? isPrivate
      ? 'saving…'
      : 'sending…'
    : isPrivate
      ? 'save blurb'
      : 'send blurb';
  $('entry-body').readOnly = sending;
  $('add-photo').disabled = sending || photoLoading;
  $('remove-photo').disabled = sending;
  $('entry-photo').disabled = sending;
  $('entry-audience').disabled = sending;
  $('audience-toggle').disabled = sending;
  $('tag-toggle').disabled = sending;
  $('tag-toggle').hidden = isPrivate;
  if (isPrivate) {
    draftTags.clear();
    closeTagPicker(false);
    renderDraftTags();
  }
  $('audience-label').textContent = isPrivate ? 'for you' : 'for friends';
  $('audience-toggle').setAttribute(
    'aria-label',
    'audience: ' + (isPrivate ? 'for you, private' : 'for friends, public'),
  );
  audienceOptions.forEach((option) =>
    option.setAttribute(
      'aria-checked',
      String(option.dataset.audience === $('entry-audience').value),
    ),
  );
  const sentPrivate = lastSentPost?.audience === 'private';
  $('sent-title').textContent = sentPrivate ? 'just for you.' : 'out there.';
  $('sent-copy').textContent = sentPrivate
    ? 'saved privately in your journal.'
    : 'shared with your friends.';
  $('back-to-friends').textContent = sentPrivate
    ? 'view your journal'
    : 'back to friends';
}
function clearComposeError() {
  $('compose-status').textContent = '';
  $('entry-body').removeAttribute('aria-invalid');
}
function composeError(message, field) {
  $('compose-status').textContent = message;
  if (field) {
    $(field).setAttribute('aria-invalid', 'true');
    $(field).focus();
  }
}
function updateFeedStatus() {
  $('feed-window-title').textContent = 'little moments, from your people.';
  $('write-cta').textContent = 'write a blurb';
}

// Refresh and application events
// Coordinates renderers after changes. Event handlers below connect the static
// HTML controls.
function refresh() {
  updateFeedStatus();
  updateComposer();
  renderFeed([...friendsPosts, ...ownPosts]);
  renderJournal();
  updateActivityBadge();
  scheduleExpiry();
}
document
  .querySelectorAll('[data-view]')
  .forEach((button) =>
    button.addEventListener('click', () => setView(button.dataset.view)),
  );
$('write-cta').addEventListener('click', () => setView('write'));
$('journal-write').addEventListener('click', () => setView('write'));
$('next-slot').addEventListener('click', () => {
  demoOffsetMs += quarterHourMs - (demoMoment().date.getTime() % quarterHourMs);
  updateComposer();
  updateFeedStatus();
  expireFeed();
  scheduleNextSlot();
});
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) {
    updateComposer();
    updateFeedStatus();
    expireFeed();
    scheduleNextSlot();
  }
});
$('back-to-friends').addEventListener('click', () => {
  if (lastSentPost?.audience === 'private') {
    selectJournalTab('private');
    setView('journal');
    $('journal').scrollTop = 0;
    return;
  }
  setView('friends');
  const index = feedItems.indexOf(lastSentPost);
  if (index !== -1) turnTo(targetBlurb + ringDistance(index, targetBlurb));
});
$('composer').addEventListener('submit', async (event) => {
  event.preventDefault();
  const body = $('entry-body').value.trim().toLowerCase();
  if (sending || photoLoading) return;
  clearComposeError();
  const moment = demoMoment();
  if (usedSlots.has(moment.slot)) {
    composeError('this little moment already has a blurb.');
    return;
  }
  if (!body) {
    composeError('a few words first.', 'entry-body');
    return;
  }
  if (
    $('entry-body').value.length > blurbCharacterLimit ||
    body.length > blurbCharacterLimit
  ) {
    composeError('keep this one to 140 characters.', 'entry-body');
    return;
  }
  const hourSlot = Math.floor(moment.date.getTime() / hourMs);
  if (draftPhoto && usedPhotoHours.has(hourSlot)) {
    composeError('let this one be words. your photo already has its moment.');
    return;
  }
  sending = true;
  closeAudience(false);
  closeTagPicker(false);
  const audience =
    $('entry-audience').value === 'private' ? 'private' : 'friends';
  const day =
    moment.date.getFullYear() +
    '-' +
    String(moment.date.getMonth() + 1).padStart(2, '0') +
    '-' +
    String(moment.date.getDate()).padStart(2, '0');
  lastSentPost = {
    date: day,
    hour: moment.date.getHours(),
    minute: moment.date.getMinutes(),
    createdAt: moment.date.getTime(),
    name: profile.name,
    username: profile.username,
    isOwn: true,
    audience,
    body,
    photo: draftPhoto,
    tags: audience === 'private' ? [] : [...draftTags].filter(canTag),
  };
  draftTags.clear();
  renderDraftTags();
  if (draftPhoto) usedPhotoHours.add(hourSlot);
  clearDraftPhoto(false);
  ownPosts.push(lastSentPost);
  usedSlots.add(moment.slot);
  refresh();
  if (!motionQuery.matches) {
    try {
      await $('composer').animate(
        [
          { opacity: 1, transform: 'translateY(0)' },
          { opacity: 0, transform: 'translateY(-10px)' },
        ],
        { duration: 180, easing: 'ease-out' },
      ).finished;
    } catch {}
  }
  $('composer').reset();
  $('entry-audience').value = audience;
  sending = false;
  updateComposer();
  if (!$('write').hidden && !$('note-sent').hidden)
    $('sent-title').focus({ preventScroll: true });
});
function blockBlurbInsertion(event) {
  event.preventDefault();
  $('compose-status').textContent = 'type it here. pasting is off for blurbs.';
}
$('entry-body').addEventListener('paste', blockBlurbInsertion);
$('entry-body').addEventListener('drop', blockBlurbInsertion);
$('entry-body').addEventListener('dragover', (event) => {
  event.preventDefault();
  if (event.dataTransfer) event.dataTransfer.dropEffect = 'none';
});
$('entry-body').addEventListener('beforeinput', (event) => {
  if (
    event.inputType.startsWith('insertFromPaste') ||
    event.inputType === 'insertFromDrop'
  )
    blockBlurbInsertion(event);
});

// CSS keeps drafting lowercase without disrupting native undo or IME
// composition.
// Normalize the saved body at submission.
$('entry-body').addEventListener('input', () => {
  clearComposeError();
  updateComposer();
});
$('entry-audience').addEventListener('change', updateComposer);
// Start after every shared state variable and listener above has been
// initialized.
refresh();
scheduleNextSlot();
window.dispatchEvent(new Event('blurbable-demo-ready'));
