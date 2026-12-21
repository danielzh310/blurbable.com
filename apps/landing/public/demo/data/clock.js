// Demo clock and posting windows
// Advances from a fixed sample date. Quarter-hour posts and hourly photos use
// separate limits.
const demoDate = '2026-10-08';
const dateLabel = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  year: 'numeric',
});

const quarterHourMs = 15 * 60 * 1000,
  hourMs = 60 * 60 * 1000,
  dayMs = 24 * hourMs;
const demoStartedAt = Date.now(),
  demoEpoch = new Date(demoDate + 'T16:04:00').getTime();
let demoOffsetMs = 0;
const usedSlots = new Set(),
  usedPhotoHours = new Set();
function demoMoment() {
  const date = new Date(demoEpoch + Date.now() - demoStartedAt + demoOffsetMs);
  return { date, slot: Math.floor(date.getTime() / quarterHourMs) };
}

// Scheduled chats use local calendar dates while the demo clock can still
// advance them for testing. Sample posts keep their fixed timeline.
export function chatTime() {
  return Date.now() + demoOffsetMs;
}

function advancePostingWindow() {
  demoOffsetMs += quarterHourMs - (demoMoment().date.getTime() % quarterHourMs);
}

export {
  advancePostingWindow,
  dateLabel,
  dayMs,
  demoDate,
  demoEpoch,
  demoMoment,
  hourMs,
  quarterHourMs,
  usedPhotoHours,
  usedSlots,
};
