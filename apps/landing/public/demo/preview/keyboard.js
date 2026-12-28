// Desktop-only phone chrome. Physical typing and touch-device keyboards stay native.
(() => {
  const phone = document.querySelector('.phone');
  const desktop = matchMedia('(hover: hover) and (pointer: fine)');
  const keyboard = document.createElement('div');
  keyboard.className = 'preview-keyboard';
  keyboard.hidden = true;
  // This is a pointer alternative to typing in the accessible, focused field.
  keyboard.setAttribute('aria-hidden', 'true');
  phone.append(keyboard);
  new ResizeObserver(() => {
    phone.style.setProperty(
      '--preview-keyboard-height',
      keyboard.offsetHeight + 'px',
    );
  }).observe(keyboard);
  let field = null;
  let shift = false;
  let symbols = false;
  let pointerDown = false;

  function row(keys, className = '') {
    const line = document.createElement('div');
    line.className = 'key-row ' + className;
    for (const key of keys) {
      const button = document.createElement('button');
      button.type = 'button';
      button.tabIndex = -1;
      button.dataset.key = key;
      const labels = { shift: '⇧', delete: '⌫', hide: '⌄' };
      button.textContent = labels[key] || key;
      line.append(button);
    }
    keyboard.append(line);
  }

  function render() {
    keyboard.replaceChildren();
    const samsung = document.documentElement.dataset.device === 'android';
    if (samsung && !symbols) row('1234567890', 'number-row');
    if (symbols) {
      row('1234567890');
      row(['-', '/', ':', ';', '(', ')', '$', '&', '@', '"']);
      row(['.', ',', '?', '!', "'", '#', '%', '+', 'delete']);
    } else {
      const letters = (text) => (shift ? text.toUpperCase() : text);
      row(letters('qwertyuiop'));
      row(letters('asdfghjkl'), 'home-row');
      row(['shift', ...letters('zxcvbnm'), 'delete']);
    }
    const action = field.matches('textarea')
      ? 'return'
      : field.matches('.chat-compose input')
        ? 'send'
        : field.type === 'search'
          ? 'search'
          : 'done';
    row([
      symbols ? 'abc' : '123',
      ...(samsung ? [','] : []),
      'space',
      ...(samsung ? ['.'] : []),
      action,
    ]);
    row(['hide'], 'dismiss-row');
    keyboard.dataset.shift = String(shift);
  }

  function sync() {
    const active = document.activeElement;
    const next =
      desktop.matches &&
      phone.contains(active) &&
      active.matches(
        'textarea, input:not([type]), input[type=text], input[type=search]',
      ) &&
      !active.readOnly &&
      !active.disabled &&
      active.getClientRects().length
        ? active
        : null;
    if (next === field) return;
    field = next;
    keyboard.hidden = !field;
    phone.classList.toggle('preview-typing', !!field);
    if (!field) return;
    shift = symbols = false;
    render();
    field.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }

  // Let a tap on Send or a search result finish before moving that control.
  document.addEventListener(
    'pointerdown',
    () => {
      pointerDown = true;
    },
    true,
  );
  function endPointer() {
    pointerDown = false;
    requestAnimationFrame(sync);
  }
  document.addEventListener('pointerup', endPointer, true);
  document.addEventListener('pointercancel', endPointer, true);
  document.addEventListener('focusin', () => {
    if (!pointerDown || document.activeElement.matches('input, textarea'))
      sync();
  });
  document.addEventListener('focusout', () => {
    requestAnimationFrame(() => {
      if (!pointerDown) sync();
    });
  });
  desktop.addEventListener('change', sync);
  new MutationObserver(() => {
    if (field) render();
  }).observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['data-device'],
  });

  keyboard.addEventListener('pointerdown', (event) => event.preventDefault());
  keyboard.addEventListener('click', (event) => {
    const key = event.target.closest('button')?.dataset.key;
    if (!key || !field || document.activeElement !== field) return;
    switch (key) {
      case 'shift':
        shift = !shift;
        break;
      case 'abc':
      case '123':
        symbols = !symbols;
        shift = false;
        break;
      case 'hide':
      case 'search':
      case 'done':
        field.blur();
        return;
      case 'send':
        field.form.requestSubmit();
        symbols = shift = false;
        break;
      case 'delete':
        document.execCommand('delete');
        return;
      default:
        // Native edits preserve selection, undo, maxlength and existing input handlers.
        document.execCommand(
          'insertText',
          false,
          key === 'space' ? ' ' : key === 'return' ? '\n' : key,
        );
        if (!shift) return;
        shift = false;
    }
    render();
  });
  // Let the active dialog handle Escape first. Elsewhere, dismiss only the
  // simulated keyboard so a hardware keyboard can keep editing the field.
  document.addEventListener('keydown', (event) => {
    if (
      event.key !== 'Escape' ||
      event.defaultPrevented ||
      event.isComposing ||
      !field ||
      event.target !== field
    )
      return;
    field = null;
    keyboard.hidden = true;
    phone.classList.remove('preview-typing');
  });
})();
