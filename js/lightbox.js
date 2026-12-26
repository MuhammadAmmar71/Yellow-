/* =========================================================
   LIGHTBOX — full-screen photo/video viewer with inline caption
   editing and delete (removes DB row + storage file).
   ========================================================= */

const lightboxModal = document.getElementById('lightboxModal');
const lightboxImage = document.getElementById('lightboxImage');
const lightboxVideo = document.getElementById('lightboxVideo');
const lightboxMeta = document.getElementById('lightboxMeta');
const lightboxCaptionInput = document.getElementById('lightboxCaptionInput');
const lightboxError = document.getElementById('lightboxError');
const lightboxSavedMsg = document.getElementById('lightboxSavedMsg');
const captionEditForm = document.getElementById('captionEditForm');
const saveCaptionBtn = document.getElementById('saveCaptionBtn');
const deletePhotoBtn = document.getElementById('deletePhotoBtn');

let currentPhotoIndex = null; // index into currentDisplayedPhotos

function openLightbox(index) {
  currentPhotoIndex = index;
  renderLightbox();
  lightboxModal.classList.remove('hidden');
  lightboxModal.classList.add('flex');
}

// Stops playback and unloads the current video, if any.
function resetLightboxVideo() {
  lightboxVideo.onloadedmetadata = null;
  lightboxVideo.onerror = null;
  lightboxVideo.pause();
  lightboxVideo.removeAttribute('src');
  lightboxVideo.load();
}

function closeLightbox() {
  resetLightboxVideo();
  lightboxModal.classList.add('hidden');
  lightboxModal.classList.remove('flex');
  currentPhotoIndex = null;
}

async function renderLightbox() {
  const photo = currentDisplayedPhotos[currentPhotoIndex];

  if (!photo) return;

  // Clear the currently displayed image immediately
  lightboxImage.removeAttribute('src');
  lightboxImage.alt = '';
  resetLightboxVideo();

  // Show whichever element matches this item
  const isVideo = isVideoPath(photo.image_url);
  const mediaEl = isVideo ? lightboxVideo : lightboxImage;
  const itemLabel = isVideo ? 'video' : 'photo';
  lightboxImage.classList.toggle('hidden', isVideo);
  lightboxVideo.classList.toggle('hidden', !isVideo);
  lightboxImage.classList.remove('lightbox-loading');
  lightboxVideo.classList.remove('lightbox-loading');

  // Update text immediately
  lightboxCaptionInput.value = photo.caption || '';

  lightboxMeta.textContent = photo.created_at
    ? new Date(photo.created_at).toLocaleDateString(undefined, {
        year: 'numeric',
        month: 'long',
        day: 'numeric'
      })
    : '';

  lightboxError.classList.add('hidden');
  lightboxSavedMsg.classList.add('hidden');

  const showNav = currentDisplayedPhotos.length > 1;

  document.getElementById('lightboxPrev').style.display =
    showNav ? '' : 'none';

  document.getElementById('lightboxNext').style.display =
    showNav ? '' : 'none';

  // Show a loading state while the new image is being prepared
  mediaEl.classList.add('lightbox-loading');

  const imageUrl = await getPhotoUrl(photo.image_url);

  // Important:
  // The user may have clicked Next/Previous while the URL was loading.
  // Don't allow an older request to overwrite the newer photo.
  if (
    currentDisplayedPhotos[currentPhotoIndex] !== photo
  ) {
    return;
  }

  if (!imageUrl) {
    mediaEl.classList.remove('lightbox-loading');
    lightboxError.textContent = `Could not load this ${itemLabel}.`;
    lightboxError.classList.remove('hidden');
    return;
  }

  if (isVideo) {
    lightboxVideo.onloadedmetadata = () => {
      lightboxVideo.classList.remove('lightbox-loading');
    };
    lightboxVideo.onerror = () => {
      lightboxVideo.classList.remove('lightbox-loading');
      lightboxError.textContent =
        'Could not play this video — your browser may not support its format.';
      lightboxError.classList.remove('hidden');
    };
    lightboxVideo.src = imageUrl;
    return;
  }

  // Preload the image before putting it into the visible lightbox.
  const preloadedImage = new Image();

  preloadedImage.onload = () => {
    // Make sure we're still displaying the same photo
    if (
      currentDisplayedPhotos[currentPhotoIndex] !== photo
    ) {
      return;
    }

    lightboxImage.src = imageUrl;
    lightboxImage.alt = photo.caption || '';
    lightboxImage.classList.remove('lightbox-loading');

    // Restart the fade animation
    lightboxImage.classList.remove('lightbox-image-fade');
    void lightboxImage.offsetWidth;
    lightboxImage.classList.add('lightbox-image-fade');
  };

  preloadedImage.onerror = () => {
    if (
      currentDisplayedPhotos[currentPhotoIndex] !== photo
    ) {
      return;
    }

    lightboxImage.classList.remove('lightbox-loading');
    lightboxError.textContent = 'Could not load this photo.';
    lightboxError.classList.remove('hidden');
  };

  preloadedImage.src = imageUrl;
}

function showNextPhoto() {
  if (!currentDisplayedPhotos.length) return;
  currentPhotoIndex = (currentPhotoIndex + 1) % currentDisplayedPhotos.length;
  renderLightbox();
}
function showPrevPhoto() {
  if (!currentDisplayedPhotos.length) return;
  currentPhotoIndex = (currentPhotoIndex - 1 + currentDisplayedPhotos.length) % currentDisplayedPhotos.length;
  renderLightbox();
}

document.getElementById('closeLightbox').addEventListener('click', closeLightbox);
document.getElementById('lightboxBackdrop').addEventListener('click', closeLightbox);
document.getElementById('lightboxNext').addEventListener('click', showNextPhoto);
document.getElementById('lightboxPrev').addEventListener('click', showPrevPhoto);

// Keyboard navigation: Escape closes, arrows navigate (only while lightbox is open)
document.addEventListener('keydown', (e) => {
  if (lightboxModal.classList.contains('hidden')) return;

  // If the user is typing in an input or textarea, or using the video
  // controls (arrows seek), don't use the arrow keys for navigation.
  const activeElement = document.activeElement;

  if (
    activeElement &&
    (activeElement.tagName === 'INPUT' ||
     activeElement.tagName === 'TEXTAREA' ||
     activeElement.tagName === 'VIDEO')
  ) {
    if (e.key === 'Escape') {
      closeLightbox();
    }
    return;
  }

  switch (e.key) {
    case 'Escape':
      closeLightbox();
      break;

    case 'ArrowRight':
      showNextPhoto();
      break;

    case 'ArrowLeft':
      showPrevPhoto();
      break;
  }
});

/* ---------- Edit caption ---------- */
captionEditForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  lightboxError.classList.add('hidden');
  lightboxSavedMsg.classList.add('hidden');

  const photo = currentDisplayedPhotos[currentPhotoIndex];
  if (!photo) return;

  const newCaption = lightboxCaptionInput.value.trim();

  saveCaptionBtn.disabled = true;
  saveCaptionBtn.textContent = 'Saving...';

  try {
    const { error } = await supabaseClient
      .from(PHOTOS_TABLE)
      .update({ caption: newCaption })
      .eq('id', photo.id);

    if (error) throw error;

    // Update in-memory copies (both the displayed array and the source collection)
    photo.caption = newCaption;
    const collection = allCollections.find(c => c.id === currentCollectionId);
    if (collection) {
      const original = collection.photos.find(p => p.id === photo.id);
      if (original) original.caption = newCaption;
    }

    lightboxSavedMsg.textContent = 'Caption saved ✓';
    lightboxSavedMsg.classList.remove('hidden');

    // Update the visible thumbnail's alt text without a full re-render
    syncCollectionAfterEdit();
  } catch (err) {
    lightboxError.textContent = err.message || 'Could not save caption — please try again.';
    lightboxError.classList.remove('hidden');
  } finally {
    saveCaptionBtn.disabled = false;
    saveCaptionBtn.textContent = 'Save Caption';
  }
});

/* ---------- Delete photo ---------- */


deletePhotoBtn.addEventListener('click', async () => {
  const photo = currentDisplayedPhotos[currentPhotoIndex];
  if (!photo) return;

  const itemLabel = isVideoPath(photo.image_url) ? 'video' : 'photo';
  const confirmed = window.confirm(`Delete this ${itemLabel}? This cannot be undone.`);
  if (!confirmed) return;

  lightboxError.classList.add('hidden');
  deletePhotoBtn.disabled = true;
  deletePhotoBtn.textContent = 'Deleting...';

  try {
    // Best-effort storage cleanup — a missing/mismatched path shouldn't block
    // removing the row, so storage errors here are logged, not thrown.
    const path = photo.image_url;
    
    if (path) {
      const { error: storageErr } = await supabaseClient.storage.from(STORAGE_BUCKET).remove([path]);
      if (storageErr) console.warn('Storage cleanup failed:', storageErr.message);
    }

    const { error: dbErr } = await supabaseClient
      .from(PHOTOS_TABLE)
      .delete()
      .eq('id', photo.id);

    if (dbErr) throw dbErr;

    // Remove from in-memory state
    const collection = allCollections.find(c => c.id === currentCollectionId);
    if (collection) {
      collection.photos = collection.photos.filter(p => p.id !== photo.id);
    }

    closeLightbox();
    syncCollectionAfterEdit();
  } catch (err) {
    lightboxError.textContent = err.message || `Could not delete ${itemLabel} — please try again.`;
    lightboxError.classList.remove('hidden');
  } finally {
    deletePhotoBtn.disabled = false;
    deletePhotoBtn.textContent = 'Delete';
  }
});
