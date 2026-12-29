import { showLayer, hideLayer } from '../../shared/motion.js';
import { demoMoment, hourMs, usedPhotoHours } from '../../data/clock.js';
import { $, element } from '../../shared/dom.js';
import { identity, isLive } from '../../data/post-store.js';
import {
  clearComposeError,
  closeAudience,
  composeError,
  updateComposer,
} from '../write/composer.js';
import { addBubbleOutline } from '../blurbs/cards.js';
import { createLikeButton } from '../reactions/reactions.js';
import { syncOverlays } from '../../shell/overlays.js';
import {
  focusJournalCollection,
  renderJournalCollections,
} from '../journal/journal.js';

// Photo attachment and viewer
// Owns local object URLs, image loading, the hourly photo limit, and the
// independent photo heart.
let draftPhoto = null,
  photoLoading = false,
  photoRequest = 0,
  viewedPost = null,
  photoOpener = null;
const photoHour = () => Math.floor(demoMoment().date.getTime() / hourMs);
function updatePreviewAlt() {
  $('photo-preview').alt = $('photo-alt').value.trim() || 'your attached photo';
}
$('photo-alt').addEventListener('input', updatePreviewAlt);

function updateDraftPhoto() {
  $('photo-field').hidden = !draftPhoto;
  if (draftPhoto) $('photo-preview').src = draftPhoto;
  else $('photo-preview').removeAttribute('src');
  $('photo-field').setAttribute('aria-busy', String(photoLoading));
  $('add-photo').setAttribute('aria-pressed', String(!!draftPhoto));
  $('add-photo').querySelector('span').textContent = photoLoading
    ? 'preparing…'
    : draftPhoto
      ? 'change photo'
      : 'photo';
}
function clearDraftPhoto(release = true) {
  photoRequest++;
  photoLoading = false;
  if (release && draftPhoto) URL.revokeObjectURL(draftPhoto);
  draftPhoto = null;
  $('photo-alt').value = '';
  updatePreviewAlt();
  $('entry-photo').value = '';
  updateDraftPhoto();
}
let photoLoadTimeout;
function finishPhotoLoad(failed = false) {
  clearTimeout(photoLoadTimeout);
  if ($('photo-viewer').hidden) return;
  $('viewer-image').setAttribute('aria-busy', 'false');
  $('photo-load-status').hidden = !failed;
  $('photo-load-status').classList.toggle('is-error', failed);
  $('photo-load-message').textContent = failed
    ? 'this photo couldn’t load. close it and try again.'
    : '';
  $('viewer-image').classList.toggle('is-loading', failed);
}
$('viewer-image').addEventListener('load', () => finishPhotoLoad());
$('viewer-image').addEventListener('error', () => finishPhotoLoad(true));
function openPhoto(post, opener) {
  if (!post.photo || (!post.isOwn && !isLive(post))) return;
  closeAudience(false);
  viewedPost = post;
  photoOpener = opener;
  $('viewer-title').textContent = identity(post).name;
  $('viewer-username').textContent = '@' + identity(post).username;
  if (post.edited) $('viewer-username').append(' · edited');
  let tags = $('viewer-tags');
  if (!tags) {
    tags = element('p');
    tags.id = 'viewer-tags';
    $('viewer-title').parentElement.append(tags);
  }
  tags.textContent =
    post.audience !== 'private' && post.tags?.length
      ? 'with ' + post.tags.map((person) => '@' + person.username).join(' · ')
      : '';
  tags.hidden = !tags.textContent;
  $('viewer-caption').textContent = post.body;
  $('viewer-blurb').classList.toggle('is-own', !!post.isOwn);
  if (!$('viewer-blurb').querySelector('.bubble-outline'))
    addBubbleOutline($('viewer-blurb'));
  clearTimeout(photoLoadTimeout);
  $('photo-load-status').hidden = false;
  $('photo-load-status').classList.remove('is-error');
  $('photo-load-message').textContent = 'loading photo…';
  $('viewer-image').classList.add('is-loading');
  $('viewer-image').setAttribute('aria-busy', 'true');
  $('viewer-image').src = post.photo;
  $('viewer-image').alt = post.photoAlt || 'photo from ' + identity(post).name;
  const heart = createLikeButton(post, 'photo');
  heart.id = 'viewer-like';
  $('viewer-reaction').replaceChildren(heart);
  showLayer($('photo-viewer'), photoOpener);
  if ($('viewer-image').complete)
    finishPhotoLoad(!$('viewer-image').naturalWidth);
  else photoLoadTimeout = window.setTimeout(() => finishPhotoLoad(true), 15000);
  syncOverlays();
  $('photo-viewer').focus({ preventScroll: true });
}
function closePhoto() {
  clearTimeout(photoLoadTimeout);
  const collectionPost = photoOpener?.closest(
    '#journal-liked-posts,#journal-tagged-posts',
  )
    ? viewedPost
    : null;
  hideLayer($('photo-viewer'), photoOpener, () => {
    $('viewer-image').removeAttribute('src');
  });
  viewedPost = null;
  syncOverlays();
  if (collectionPost) {
    renderJournalCollections();
    focusJournalCollection(collectionPost, 'photo');
  } else if (photoOpener?.isConnected)
    photoOpener.focus({ preventScroll: true });
  else
    document
      .querySelector('.view:not([hidden]) h1')
      .focus({ preventScroll: true });
  photoOpener = null;
}
$('close-photo').addEventListener('click', closePhoto);
$('viewer-image').addEventListener('click', closePhoto);
$('photo-viewer').addEventListener('click', (event) => {
  if (event.target === $('photo-viewer')) closePhoto();
});
$('photo-viewer').addEventListener('keydown', (event) => {
  if (event.key === 'Escape') {
    event.preventDefault();
    closePhoto();
  }
  if (event.key === 'Tab') {
    event.preventDefault();
    const controls = [$('viewer-like'), $('close-photo')],
      index = controls.indexOf(document.activeElement);
    controls[
      index < 0
        ? event.shiftKey
          ? 1
          : 0
        : (index + (event.shiftKey ? -1 : 1) + controls.length) %
          controls.length
    ].focus();
  }
});
$('add-photo').addEventListener('click', () => {
  if (usedPhotoHours.has(photoHour())) {
    composeError('let this one be words. your photo already has its moment.');
    return;
  }
  $('entry-photo').click();
});
$('remove-photo').addEventListener('click', () => {
  clearDraftPhoto();
  clearComposeError();
  updateComposer();
  $('add-photo').focus();
});
$('entry-photo').addEventListener('change', async () => {
  const file = $('entry-photo').files[0];
  $('entry-photo').value = '';
  if (!file) return;
  clearComposeError();
  if (usedPhotoHours.has(photoHour())) {
    composeError('let this one be words. your photo already has its moment.');
    return;
  }
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
    composeError('try a jpg, png or webp photo.');
    return;
  }
  if (file.size > 15 * 1024 * 1024) {
    composeError('a smaller photo, please. under 15 mb works.');
    return;
  }
  const request = ++photoRequest;
  photoLoading = true;
  updateDraftPhoto();
  updateComposer();
  let bitmap;
  try {
    bitmap = await createImageBitmap(file);
    if (request !== photoRequest) return;
    if (bitmap.width * bitmap.height > 40 * 1000 * 1000)
      throw new Error('large image');
    const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height)),
      canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const context = canvas.getContext('2d');
    context.fillStyle = '#fff';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    // Re-encode a still image so the prototype keeps no source metadata or animation.
    const blob = await new Promise((resolve) =>
      canvas.toBlob(resolve, 'image/jpeg', 0.85),
    );
    if (!blob) throw new Error('image conversion');
    if (request !== photoRequest) return;
    // Keep the current photo and description if the replacement fails.
    const nextPhoto = URL.createObjectURL(blob);
    if (draftPhoto) URL.revokeObjectURL(draftPhoto);
    draftPhoto = nextPhoto;
    $('photo-alt').value = '';
    updatePreviewAlt();
  } catch {
    if (request === photoRequest)
      composeError('couldn’t open that photo. try a smaller jpg, png or webp.');
  } finally {
    bitmap?.close();
    if (request === photoRequest) {
      photoLoading = false;
      updateDraftPhoto();
      updateComposer();
    }
  }
});

export {
  clearDraftPhoto,
  closePhoto,
  draftPhoto,
  openPhoto,
  photoLoading,
  viewedPost,
};
