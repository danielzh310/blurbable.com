import { flushSync } from 'react-dom';

// Snapshot only the changing surface. Leave the header and demo session mounted.
export function transitionContent(update: () => void) {
  if (
    !document.startViewTransition ||
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  ) {
    update();
    return;
  }
  const transition = document.startViewTransition(() => flushSync(update));
  return transition.updateCallbackDone;
}
