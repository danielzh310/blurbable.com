import { updateComposer } from '../features/write/composer.js';
import { renderJournal } from '../features/journal/journal.js';
import { scheduleExpiry } from './timers.js';
import { createExplore } from '../features/explore/explore.js';
import { createActivity } from '../features/activity/activity.js';
import { createChats } from '../features/chats/chats.js';
import { people, profile } from '../data/people.js';
import { demoMoment } from '../data/clock.js';

function refresh() {
  updateComposer();
  renderJournal();
  updateActivityBadge();
  scheduleExpiry();
}

// Instantiate once the entry module has loaded every feature and its listeners.
let renderExplore, closeCheckIn, updateActivityBadge, chats;
function startDemo() {
  ({ renderExplore, closeCheckIn } = createExplore());
  updateActivityBadge = createActivity();
  chats = createChats({
    profile,
    people,
    now: () => demoMoment().date.getTime(),
  });
}

export { chats, closeCheckIn, refresh, renderExplore, startDemo };
