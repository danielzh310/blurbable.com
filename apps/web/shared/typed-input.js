function requireTypedBlurb(field, status) {
  function block(event) {
    event.preventDefault();
    status.textContent = 'type it here. pasting is off for blurbs.';
  }
  field.addEventListener('paste', block);
  field.addEventListener('drop', block);
  field.addEventListener('dragover', (event) => {
    event.preventDefault();
    if (event.dataTransfer) event.dataTransfer.dropEffect = 'none';
  });
  field.addEventListener('beforeinput', (event) => {
    if (
      event.inputType.startsWith('insertFromPaste') ||
      event.inputType === 'insertFromDrop'
    )
      block(event);
  });
}

export { requireTypedBlurb };
