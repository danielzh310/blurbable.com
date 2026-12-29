// Keep focus and visibility synchronous. Only the outgoing pixels linger.
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const active = new Map();
const settle = 'cubic-bezier(.22,1,.36,1)';
export const move = 'cubic-bezier(.45,0,.2,1)';

reduced.addEventListener('change', () => {
  if (reduced.matches) for (const finish of active.values()) finish();
});

// Cap the cascade at the first few visible rows, including long contact lists.
export function stagger(root, selector) {
  if (reduced.matches || !root.offsetWidth) return;
  const rows = [...root.querySelectorAll(selector)].filter(
    (row) => !row.hidden,
  );
  rows.slice(0, 10).forEach((row, index) => {
    row.animate(
      [
        { opacity: 0, translate: '0 5px' },
        { opacity: 1, translate: 'none' },
      ],
      {
        duration: 220,
        delay: Math.min(index, 4) * 30,
        easing: settle,
        fill: 'backwards',
      },
    );
  });
}

// The opener is the shared element. Measure in the phone's coordinate system
// so the card still meets its thread in a scaled desktop device frame.
function collapsed(panel, opener, expand) {
  const to = panel.getBoundingClientRect();
  const from = opener?.getBoundingClientRect();
  if (!from?.width || !to.width) return 'scale(.95)';
  const ratio = panel.offsetWidth / to.width;
  const x = (from.left + from.width / 2 - to.left - to.width / 2) * ratio;
  const y = (from.top + from.height / 2 - to.top - to.height / 2) * ratio;
  const scale = expand ? Math.min(1, from.width / to.width) : 0.95;
  const offset = expand ? 1 : 0.05;
  return `translate(${x * offset}px,${y * offset}px) scale(${scale})`;
}

function animateLayer(layer, opener, closing, cleanup) {
  const expand = layer.id === 'read-viewer';
  const panel = layer.querySelector(
    '.read-sheet,.photo-sheet,.people-sheet,.blurb-panel',
  );
  if (!panel || !layer.offsetWidth || reduced.matches) {
    layer.hidden = closing;
    cleanup?.();
    return;
  }
  const anchor = expand
    ? opener?.closest('.discover-tile,.blurb-card') || opener
    : opener;
  const start = collapsed(panel, anchor, expand);
  const duration = expand ? 280 : 220;
  const options = {
    duration: closing ? Math.round(duration * 0.8) : duration,
    easing: expand ? move : settle,
    direction: closing ? 'reverse' : 'normal',
    fill: 'both',
  };
  if (closing) {
    // Preserve the current layout until cleanup, without adding another set
    // of IDs, interactive controls, or copies of user content to the document.
    layer.style.setProperty(
      'display',
      getComputedStyle(layer).display,
      'important',
    );
    layer.inert = true;
    layer.hidden = true;
  }
  const fade = layer.animate([{ opacity: 0 }, { opacity: 1 }], options);
  const travel = panel.animate(
    [{ transform: start }, { transform: 'none' }],
    options,
  );
  function finish(discard = false) {
    if (active.get(layer) !== finish) return;
    active.delete(layer);
    fade.cancel();
    travel.cancel();
    if (closing) {
      layer.style.removeProperty('display');
      layer.inert = false;
      if (!discard) cleanup?.();
    }
  }
  active.set(layer, finish);
  travel.onfinish = travel.oncancel = () => finish();
}

export function showLayer(layer, opener) {
  active.get(layer)?.(true);
  layer.hidden = false;
  layer.inert = false;
  animateLayer(layer, opener, false);
}

export function hideLayer(layer, opener, cleanup) {
  if (layer.hidden) return;
  active.get(layer)?.();
  animateLayer(layer, opener, true, cleanup);
}
