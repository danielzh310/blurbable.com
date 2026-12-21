import { createIcon, element } from '../../shared/dom.js';
import { eventGuests } from './event-people.js';

const day = new Intl.DateTimeFormat('en-US', {
  weekday: 'short',
  month: 'short',
  day: 'numeric',
});
const time = new Intl.DateTimeFormat('en-US', {
  hour: 'numeric',
  minute: '2-digit',
});
const stamp = (date) => day.format(date) + ' · ' + time.format(date);
const localDateTime = (date) =>
  new Date(date.getTime() - date.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 16);

function timetable(event) {
  const sameDay = event.start.toDateString() === event.end.toDateString();
  return (
    stamp(event.start) +
    ' – ' +
    (sameDay ? time.format(event.end) : stamp(event.end))
  );
}

// Each event links to its own history. The whole row opens the branch.
export function eventLink(event, open) {
  const link = element('button', 'chat-event-link');
  link.type = 'button';
  link.dataset.room = event.id;
  const calendar = element('span', 'chat-calendar');
  calendar.append(
    element(
      'span',
      '',
      event.start.toLocaleDateString('en-US', { month: 'short' }),
    ),
    element('strong', '', String(event.start.getDate())),
  );
  const details = element('span', 'chat-event-details');
  details.append(
    element('strong', '', event.name),
    element('span', '', timetable(event)),
  );
  link.append(calendar, details, createIcon('chevron-right'));
  link.addEventListener('click', open);
  return link;
}

export function eventSchedule(event) {
  const details = element('div', 'chat-schedule');
  const text = element('div', 'chat-event-details');
  text.append(
    element('strong', '', timetable(event)),
    element('span', '', 'chat closes ' + stamp(event.expires)),
  );
  details.append(createIcon('calendar-days'), text);
  // Keep the meeting place out of the inbox and parent chat previews.
  if (event.location) {
    const place = element('span', 'chat-event-location');
    place.append(element('span', 'sr-only', 'location: '), event.location);
    details.append(createIcon('map-pin'), place);
  }
  return details;
}

export function eventEditor({
  parent,
  profile,
  now,
  back,
  pickPeople,
  create,
}) {
  const form = element('form', 'chat-event-form event-editor');
  const header = element('header', 'event-heading');
  back.setAttribute('aria-label', 'back to ' + parent.name);
  const title = element('h1', '', 'new event chat');
  title.tabIndex = -1;
  header.append(back, title, element('p', '', parent.name));
  form.append(header);
  function field(caption, type, required = true) {
    const label = element('label', '', caption);
    const input = element('input');
    input.type = type;
    input.required = required;
    label.append(input);
    form.append(label);
    return input;
  }
  const name = field('event name', 'text');
  name.placeholder = 'e.g. dinner at mira’s';
  name.maxLength = 48;
  const error = element('p', 'chat-error');
  error.setAttribute('role', 'alert');
  const guests = eventGuests(parent, profile, pickPeople, () => {
    error.textContent = '';
  });
  form.append(guests.trigger);
  const place = field('location (optional)', 'text', false);
  place.placeholder = 'place or address';
  place.maxLength = 160;
  place.autocomplete = 'off';
  const start = field('starts', 'datetime-local');
  const end = field('ends', 'datetime-local');
  const nextHour = new Date(now());
  nextHour.setHours(nextHour.getHours() + 1, 0, 0, 0);
  start.value = localDateTime(nextHour);
  start.min = localDateTime(new Date(now()));
  const retention = element('label', '', 'close chat');
  const days = element('select');
  days.add(new Option('when the event ends', '0'));
  for (let count = 1; count <= 30; count++) {
    days.add(
      new Option(
        count + (count === 1 ? ' day later' : ' days later'),
        String(count),
      ),
    );
  }
  days.value = '2';
  const picker = element('span', 'event-close-picker');
  picker.append(days, createIcon('chevron-down'));
  retention.append(picker);
  const summary = element('p', 'event-expiry');
  summary.setAttribute('aria-live', 'polite');
  form.append(retention, summary);
  function updateExpiry() {
    const closes = new Date(end.value);
    closes.setDate(closes.getDate() + Number(days.value));
    summary.textContent =
      end.validity.valid && Number.isFinite(+closes)
        ? 'messages disappear ' + stamp(closes)
        : '';
  }
  function updateTimes() {
    const from = new Date(start.value);
    const until = new Date(end.value);
    if (Number.isFinite(+from)) {
      end.min = localDateTime(new Date(+from + 60000));
      if (!end.value || until <= from) {
        end.value = localDateTime(new Date(+from + 2 * 3600000));
      }
    }
    updateExpiry();
  }
  updateTimes();
  start.addEventListener('change', updateTimes);
  end.addEventListener('change', updateExpiry);
  days.addEventListener('change', updateExpiry);

  form.append(error, element('button', 'primary', 'create event chat'));
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const invited = guests.selected();
    const from = new Date(start.value);
    const until = new Date(end.value);
    if (!name.value.trim()) error.textContent = 'give the event a name.';
    else if (!(until > from && from >= now() - 60000))
      error.textContent = 'choose a start time and a later end time.';
    else if (!invited.length) {
      error.textContent = 'invite at least one person.';
      guests.trigger.focus();
    } else
      create(name.value.trim(), [profile, ...invited], {
        start: from,
        end: until,
        days: Number(days.value),
        location: place.value.trim(),
      });
  });
  return form;
}
