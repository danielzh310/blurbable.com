const $ = (id) => document.getElementById(id);
// The selected Lucide icons are generated from the pinned package into icons.js.
const createIcon = window.blurbableIcons.create;

function element(tag, cls, text) {
  const el = document.createElement(tag);
  if (cls) el.className = cls;
  if (text) el.textContent = text;
  return el;
}

// Dismiss just the innermost surface, once per key press. An input method
// may also use Escape to cancel a character that's still being composed.
function onEscape(surface, dismiss) {
  surface.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape' || event.defaultPrevented || event.isComposing)
      return;
    event.preventDefault();
    event.stopPropagation();
    if (!event.repeat) dismiss();
  });
}

export { $, createIcon, element, onEscape };
