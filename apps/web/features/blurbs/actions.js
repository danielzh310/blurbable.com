import { showLayer, hideLayer } from '../../shared/motion.js';
import { $, createIcon, element } from '../../shared/dom.js';
import { requireTypedBlurb } from '../../shared/typed-input.js';
import {
  blurbCharacterLimit,
  isLive,
  ownsPost,
  updateBlurb,
} from '../../data/post-store.js';

// The action sheet lives inside the open thread, above the reply composer.
const layer = $('blurb-actions');
let trigger;
function closeActions(restoreFocus = true) {
  if (layer.hidden) return;
  hideLayer(layer, trigger, () => layer.replaceChildren());
  document.querySelector('.read-sheet').inert = false;
  $('close-read').inert = false;
  trigger.setAttribute('aria-expanded', 'false');
  if (restoreFocus) trigger.focus({ preventScroll: true });
  trigger = null;
}
layer.addEventListener('click', (event) => {
  if (event.target === layer) closeActions();
});

function action(label, onClick, icon, style = '') {
  const button = element('button', style, label);
  button.type = 'button';
  if (icon) button.prepend(createIcon(icon));
  button.addEventListener('click', onClick);
  return button;
}
function showPanel(title, ...controls) {
  const panel = element('div', 'blurb-panel');
  const cancel = action('cancel', () => closeActions(), null, 'blurb-cancel');
  panel.append(...controls, cancel);
  layer.setAttribute('aria-label', title);
  layer.replaceChildren(panel);
  showLayer(layer, trigger);
  const focus = panel.querySelector('textarea,button:not(.is-danger)');
  focus.focus({ preventScroll: true });
}

function editBlurb(post, commit) {
  const label = element('label', '', 'edit blurb');
  label.htmlFor = 'blurb-edit';
  const field = element('textarea');
  field.id = label.htmlFor;
  field.maxLength = blurbCharacterLimit;
  field.value = post.body;
  field.rows = 4;
  field.autocapitalize = 'off';
  const status = element('p');
  status.setAttribute('role', 'status');
  const save = action(
    'save changes',
    () => commit('edit', 'changes saved', field.value),
    null,
    'primary',
  );
  function validate() {
    const body = field.value.trim().toLowerCase();
    const remaining =
      blurbCharacterLimit - Math.max(field.value.length, body.length);
    status.textContent = remaining + ' characters left';
    save.disabled = !body || remaining < 0 || body === post.body.toLowerCase();
  }
  requireTypedBlurb(field, status);
  field.addEventListener('input', validate);
  validate();
  showPanel('edit blurb', label, field, status, save);
  field.setSelectionRange(field.value.length, field.value.length);
}

function blurbOptions(post, onChange) {
  const more = action('', open, 'ellipsis', 'blurb-options');
  more.setAttribute('aria-label', 'blurb options');
  more.setAttribute('aria-haspopup', 'dialog');
  more.setAttribute('aria-controls', layer.id);
  more.setAttribute('aria-expanded', 'false');

  function commit(kind, message, value) {
    if (trigger !== more || !updateBlurb(post, kind, value)) return;
    closeActions(kind === 'edit');
    onChange(kind, message);
  }
  function confirmDelete() {
    showPanel(
      'delete blurb',
      element('h2', '', 'delete this blurb?'),
      element('p', '', 'the blurb and its replies will be gone for good.'),
      action(
        'delete blurb',
        () => commit('delete', 'blurb deleted'),
        'trash-2',
        'is-danger',
      ),
    );
  }
  function report() {
    showPanel(
      'report blurb',
      element('h2', '', 'why are you reporting this?'),
      element(
        'p',
        '',
        'choose a reason to hide this blurb. this demo won’t send a report.',
      ),
      ...[
        'spam or scams',
        'harassment',
        'harmful content',
        'something else',
      ].map((reason) =>
        action(reason, () => commit('report', 'blurb hidden', reason)),
      ),
    );
  }
  function open() {
    trigger = more;
    more.setAttribute('aria-expanded', 'true');
    document.querySelector('.read-sheet').inert = true;
    $('close-read').inert = true;
    if (!ownsPost(post)) {
      showPanel(
        'blurb options',
        action('hide blurb', () => commit('hide', 'blurb hidden'), 'eye-off'),
        action('report blurb', report, 'flag', 'is-danger'),
      );
      return;
    }
    const options = [
      action('edit', () => editBlurb(post, commit), 'square-pen'),
    ];
    if (post.archived) {
      const destination = post.audience === 'private' ? 'private' : 'profile';
      options.push(
        action(
          'restore to ' + destination,
          () => commit('restore', 'restored to ' + destination),
          'archive-restore',
        ),
      );
    } else if (post.audience === 'private' || isLive(post) || post.pinned) {
      options.push(
        action(
          'archive',
          () => commit('archive', 'moved to archive'),
          'archive',
        ),
      );
    }
    if (post.audience !== 'private') {
      options.push(
        action(
          'make private',
          () => commit('private', 'moved to private'),
          'lock',
        ),
      );
    }
    options.push(action('delete', confirmDelete, 'trash-2', 'is-danger'));
    showPanel('your blurb', ...options);
  }
  return more;
}

export { blurbOptions, closeActions };
