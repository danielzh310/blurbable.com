import './shell/viewport.js';
import './features/settings/appearance.js';
import './features/journal/edit-profile.js';
import './data/conversations.js';
import { requireTypedBlurb } from './shared/typed-input.js';
import { $ } from './shared/dom.js';
import { setView } from './shell/navigation.js';
import { refresh, startDemo } from './shell/runtime.js';
import { scheduleNextSlot } from './shell/timers.js';

/* Blurbable © 2025–2026. Subject to the repository LICENSE. */

// Entry point for the static demo. Wire the screens after their shared state is ready.
requireTypedBlurb($('entry-body'), $('compose-status'));
requireTypedBlurb($('check-in-thought'), $('check-in-status'));

startDemo();
setView('explore', false);
refresh();
scheduleNextSlot();
window.dispatchEvent(new Event('blurbable-demo-ready'));
