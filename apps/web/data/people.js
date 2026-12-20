import { friendsPosts, ownPosts, publicPosts } from './posts.js';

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

export {
  activityLikes,
  friendRequests,
  people,
  profile,
  reservedUsernames,
  suggestedPeople,
};
