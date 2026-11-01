/* Generated from apps/web by npm run demo:sync. Edit the source, not this copy. */
/* Decorative device selection only: never reload or reset the app. */
function fitStandalonePreview() {
  if (document.documentElement.dataset.embedded !== 'false') return;
  const scale = Math.min(1, Math.max(0.3, (innerHeight - 120) / 896));
  document.documentElement.style.setProperty(
    '--standalone-scale',
    String(scale),
  );
}
window.addEventListener('resize', fitStandalonePreview);
fitStandalonePreview();
function setPreviewDevice(device) {
  if (device !== 'iphone' && device !== 'android') return;
  document.documentElement.dataset.device = device;
  document.querySelectorAll('.device-frame').forEach((frame) => {
    frame.dataset.device = device;
  });
  document.querySelectorAll('[data-preview-device]').forEach((button) => {
    button.setAttribute(
      'aria-pressed',
      String(button.dataset.previewDevice === device),
    );
  });
  window.dispatchEvent(new Event('resize'));
}
document.querySelectorAll('[data-preview-device]').forEach((button) => {
  button.addEventListener('click', () =>
    setPreviewDevice(button.dataset.previewDevice),
  );
});
setPreviewDevice(
  new URLSearchParams(location.search).get('device') === 'android'
    ? 'android'
    : 'iphone',
);
