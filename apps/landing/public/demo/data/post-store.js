import { profile } from './people.js';
import { dayMs, demoDate, demoMoment, hourMs, usedSlots } from './clock.js';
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
const isLive = (post, now = demoMoment().date.getTime()) =>
  postedAt(post) <= now && now < postedAt(post) + dayMs;
let lastSentPost = null;
// A newly shared friends or public blurb starts (or renews) the rolling window.
let exploreUntil = 0;

const newestFirst = (a, b) => postedAt(b) - postedAt(a);

// Both composers publish to the same journal and share the same posting window.
function saveBlurb(moment, body, audience, photo = null, tags = []) {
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
    photo,
    tags,
  };
  ownPosts.push(lastSentPost);
  if (audience !== 'private') exploreUntil = moment.date.getTime() + 4 * hourMs;
  usedSlots.add(moment.slot);
}

export {
  exploreUntil,
  identity,
  isLive,
  lastSentPost,
  newestFirst,
  postedAt,
  saveBlurb,
};
