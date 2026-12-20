const $ = (id) => document.getElementById(id);
// The selected Lucide icons are generated from the pinned package into icons.js.
const createIcon = window.blurbableIcons.create;

function element(tag, cls, text) {
  const el = document.createElement(tag);
  if (cls) el.className = cls;
  if (text) el.textContent = text;
  return el;
}

export { $, createIcon, element };
