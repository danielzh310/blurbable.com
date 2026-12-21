// Sample posts and profile data
// In-memory fixtures only. Private posts stay out of friends and explore feeds.
const forestPhoto = new URL('../assets/demo-forest.jpg', import.meta.url).href;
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
    photo: forestPhoto,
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
    photo: forestPhoto,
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
    audience: 'friends',
    body: 'the person ahead of me paid for my coffee. spent the walk home deciding who gets the next one.',
  },
  {
    hour: 15,
    minute: 48,
    name: 'noah',
    username: 'noah.outside',
    audience: 'friends',
    body: 'went out for five minutes of air. came back an hour later with a leaf in my pocket.',
    photo: forestPhoto,
    photoAlt: 'sunlight falling through a green forest',
  },
  {
    hour: 15,
    minute: 22,
    name: 'imani',
    username: 'imani.m',
    audience: 'friends',
    body: 'my dad still signs his texts. love, dad. every single time.',
  },
  {
    hour: 14,
    minute: 56,
    name: 'luca',
    username: 'luca.cooks',
    audience: 'friends',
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
    audience: 'friends',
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

export { friendsPosts, ownPosts, publicPosts };
