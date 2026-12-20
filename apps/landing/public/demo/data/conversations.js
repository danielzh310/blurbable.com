import { friendsPosts, publicPosts } from './posts.js';
import { activityLikes, people } from './people.js';
import { demoEpoch } from './clock.js';

let replyId = 0;
function nextReplyId() {
  return ++replyId;
}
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
      id: nextReplyId(),
      author: people[0],
      body: words[0],
      createdAt: demoEpoch - 90000,
      parentId: null,
    };
  post.replies = [
    first,
    {
      id: nextReplyId(),
      author: people[2],
      body: words[1],
      createdAt: demoEpoch - 60000,
      parentId: null,
    },
    {
      id: nextReplyId(),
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
  id: nextReplyId(),
  author: people[0],
  body: 'the long way always has the better trees.',
  createdAt: demoEpoch,
  parentId: null,
};
const walkingAnswer = {
  id: nextReplyId(),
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
    id: nextReplyId(),
    author: people[2],
    body: 'okay, coming along next time.',
    createdAt: demoEpoch,
    parentId: walkingAnswer.id,
    replyTo: alex,
  },
  {
    id: nextReplyId(),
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

export { nextReplyId };
