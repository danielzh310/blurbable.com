const mobileViewport = matchMedia(
  '(max-width:1024px) and (hover:none) and (pointer:coarse)',
);
let viewportBaseline = 0,
  viewportWidth = 0,
  viewportFrame = 0;
function fitPhoneViewport() {
  const phone = document.querySelector('.phone'),
    viewport = window.visualViewport;
  if (!mobileViewport.matches) {
    phone.style.removeProperty('--app-height');
    delete phone.dataset.keyboard;
    return;
  }
  // Preserve native pinch zoom instead of relaying out the app while zooming.
  if (viewport && Math.abs(viewport.scale - 1) > 0.02) return;
  const height = viewport?.height || window.innerHeight,
    width = window.innerWidth;
  if (Math.abs(width - viewportWidth) > 80) viewportBaseline = height;
  viewportWidth = width;
  viewportBaseline = Math.max(viewportBaseline, height);
  const typing = document.activeElement?.matches(
    'textarea,input:not([type=hidden]):not([type=file])',
  );
  phone.style.setProperty('--app-height', height + 'px');
  phone.dataset.keyboard = String(typing && viewportBaseline - height > 120);
}
function queueViewportFit() {
  cancelAnimationFrame(viewportFrame);
  viewportFrame = requestAnimationFrame(fitPhoneViewport);
}
window.visualViewport?.addEventListener('resize', queueViewportFit);
window.addEventListener('resize', queueViewportFit);
document.addEventListener('focusin', queueViewportFit);
document.addEventListener('focusout', queueViewportFit);
mobileViewport.addEventListener('change', queueViewportFit);
fitPhoneViewport();
