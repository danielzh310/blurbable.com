import { activityLikes, profile } from './people.js';
import { dayMs, demoDate, demoMoment, hourMs, quarterHourMs } from './clock.js';
import { ownPosts } from './posts.js';

// Post identity and expiration
// Live feeds expire after 24 hours; the private journal retains your own posts.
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
const blurbCharacterLimit = 140;
const ownsPost = (post) => post.isOwn && ownPosts.includes(post);
const isLive = (post, now = demoMoment().date.getTime()) =>
  !post.hidden &&
  !post.archived &&
  postedAt(post) <= now &&
  now < postedAt(post) + dayMs;
const canRead = (post) =>
  ownsPost(post) ||
  (!post.isOwn && post.audience !== 'private' && isLive(post));
let lastSentPost = null;
// The current blurb owns its window. Deleting it releases the slot immediately.
function postingWait(moment = demoMoment()) {
  if (lastSentPost?.slot !== moment.slot) return 0;
  return (moment.slot + 1) * quarterHourMs - moment.date.getTime();
}
// A newly shared friends or public blurb starts (or renews) the rolling window.
let exploreUntil = 0;

const newestFirst = (a, b) => postedAt(b) - postedAt(a);

// Both composers publish to the same journal and share the same posting window.
function saveBlurb(
  moment,
  body,
  audience,
  { photo = null, photoAlt = '', tags = [] } = {},
) {
  if (postingWait(moment)) return false;
  const day =
    moment.date.getFullYear() +
    '-' +
    String(moment.date.getMonth() + 1).padStart(2, '0') +
    '-' +
    String(moment.date.getDate()).padStart(2, '0');
  lastSentPost = {
    slot: moment.slot,
    date: day,
    hour: moment.date.getHours(),
    minute: moment.date.getMinutes(),
    createdAt: moment.date.getTime(),
    name: profile.name,
    username: profile.username,
    isOwn: true,
    audience,
    body,
    photo,
    photoAlt: photo ? photoAlt.trim() : '',
    tags,
  };
  ownPosts.push(lastSentPost);
  if (audience !== 'private') exploreUntil = moment.date.getTime() + 4 * hourMs;
  return true;
}

// Editing or changing visibility preserves the original age and posting slot.
function updateBlurb(post, action, value) {
  if (!ownsPost(post)) {
    if (!canRead(post) || !['hide', 'report'].includes(action)) return false;
    if (action === 'report') post.reportReason = value;
    post.hidden = true;
    return true;
  }
  switch (action) {
    case 'edit': {
      const body = value.trim().toLowerCase();
      if (
        !body ||
        body.length > blurbCharacterLimit ||
        body === post.body.toLowerCase()
      )
        return false;
      post.body = body;
      post.edited = true;
      break;
    }
    case 'archive':
      post.pinned = false;
      post.archived = true;
      break;
    case 'restore':
      if (!post.archived) return false;
      post.archived = false;
      // A past-day post can return to the profile, never to the live feed.
      post.pinned = post.audience !== 'private' && !isLive(post);
      break;
    case 'private':
      post.audience = 'private';
      post.archived = post.pinned = false;
      post.tags = [];
      break;
    case 'delete':
      ownPosts.splice(ownPosts.indexOf(post), 1);
      if (post.photo?.startsWith('blob:')) URL.revokeObjectURL(post.photo);
      if (lastSentPost === post) lastSentPost = null;
      break;
    default:
      return false;
  }
  if (action === 'delete' || action === 'private') {
    for (let i = activityLikes.length - 1; i >= 0; i--) {
      if (activityLikes[i].post === post) activityLikes.splice(i, 1);
    }
  }
  return true;
}

export {
  blurbCharacterLimit,
  canRead,
  exploreUntil,
  identity,
  isLive,
  lastSentPost,
  newestFirst,
  ownsPost,
  postedAt,
  postingWait,
  saveBlurb,
  updateBlurb,
};
