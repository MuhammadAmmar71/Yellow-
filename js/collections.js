/* =========================================================
   COLLECTIONS — create named collections, render grid,
   open a collection in a full-screen gallery to view/add photos.
   ========================================================= */

const collectionsGrid = document.getElementById('collectionsGrid');
const emptyCollectionsMsg = document.getElementById('emptyCollectionsMsg');

let allCollections = [];        // [{ id, name, photos: [...] }]
let currentCollectionId = null; // id of the collection currently open in the gallery
let currentDisplayedPhotos = []; // photos array in the exact order rendered (newest first) — used for lightbox nav

// Photos and videos share the same table and bucket; the file extension of the
// stored path tells them apart (upload.js guarantees videos have one of these).
const VIDEO_EXTENSIONS = /\.(mp4|m4v|mov|webm|ogv|mkv|avi|3gp|3g2|mpg|mpeg|wmv)$/i;

function isVideoPath(storagePath) {
  return VIDEO_EXTENSIONS.test(storagePath || '');
}

// "#t=0.1" makes browsers show an early frame as the video's still thumbnail.
function mediaThumbHtml(storagePath, url, alt = '') {
  return isVideoPath(storagePath)
    ? `<video src="${url}#t=0.1" muted playsinline preload="metadata" tabindex="-1"></video>`
    : `<img src="${url}" alt="${alt}" loading="lazy" />`;
}

async function getPhotoUrl(storagePath) {
  const { data, error } = await supabaseClient
    .storage
    .from(STORAGE_BUCKET)
    .createSignedUrl(storagePath, 60 * 60);

  if (error) {
    console.error('Could not create signed URL:', error.message);
    return null;
  }

  return data.signedUrl;
}

/* ---------- Load collections + their photos ---------- */
async function loadMemories() {
  const { data: collections, error: colErr } = await supabaseClient
    .from(COLLECTIONS_TABLE)
    .select('*')
    .order('created_at', { ascending: false });

  if (colErr) {
    renderEmptyState();
    return;
  }

  const { data: photos, error: photoErr } = await supabaseClient
    .from(PHOTOS_TABLE)
    .select('*')
    .order('created_at', { ascending: true });

  const photosByCollection = {};
  if (!photoErr) {
    (photos || []).forEach(p => {
      photosByCollection[p.collection_id] = photosByCollection[p.collection_id] || [];
      photosByCollection[p.collection_id].push(p);
    });
  }

  allCollections = (collections || []).map(c => ({
    ...c,
    photos: photosByCollection[c.id] || []
  }));

  await renderCollectionsGrid();
}

function renderEmptyState() {
  allCollections = [];
  collectionsGrid.innerHTML = '';
  emptyCollectionsMsg.classList.remove('hidden');
}

function escapeHtml(str) {
  return (str || '').replace(/</g, '&lt;');
}

/* ---------- Render the grid of collection cover cards ---------- */
async function renderCollectionsGrid() {
  collectionsGrid.innerHTML = '';

  if (!allCollections.length) {
    emptyCollectionsMsg.classList.remove('hidden');
    return;
  }

  emptyCollectionsMsg.classList.add('hidden');

  for (const collection of allCollections) {
    const card = document.createElement('button');

    card.type = 'button';
    card.className = 'collection-card glass rounded-2xl p-5 text-left w-full';
    card.dataset.id = collection.id;

    const previewPhotos = collection.photos.slice(-4);
    const count = Math.min(previewPhotos.length, 4);

    let previewHtml = `<div class="collection-preview-empty">✦</div>`;

    if (count) {
      const imageUrls = await Promise.all(
        previewPhotos.map(p => getPhotoUrl(p.image_url))
      );

      previewHtml = `
        <div class="collection-preview count-${count}">
          ${imageUrls
            .map((url, i) => url ? mediaThumbHtml(previewPhotos[i].image_url, url) : '')
            .join('')}
        </div>
      `;
    }

    card.innerHTML = `
      ${previewHtml}
      <p class="font-display text-lg mt-4 accent-text truncate">
        ${escapeHtml(collection.name)}
      </p>
      <p class="font-mono text-xs opacity-60 mt-1">
        ${collection.photos.length}
        ${collection.photos.length === 1 ? 'memory' : 'memories'}
      </p>
    `;

    card.addEventListener('click', () => openCollectionView(collection.id));

    collectionsGrid.appendChild(card);
  }
}

/* ---------- Collection detail / full-screen gallery ---------- */
const collectionViewModal = document.getElementById('collectionViewModal');
const collectionViewTitle = document.getElementById('collectionViewTitle');
const collectionPhotoGrid = document.getElementById('collectionPhotoGrid');
const collectionEmptyMsg = document.getElementById('collectionEmptyMsg');
const addPhotoPanel = document.getElementById('addPhotoPanel');
const deleteCollectionBtn = document.getElementById('deleteCollectionBtn');

async function openCollectionView(collectionId) {
  currentCollectionId = collectionId;

  const collection = allCollections.find(c => c.id === collectionId);

  if (!collection) return;

  collectionViewTitle.textContent = collection.name;

  await renderCollectionPhotos(collection.photos);

  addPhotoPanel.classList.toggle(
    'hidden',
    collection.photos.length > 0
  );

  collectionViewModal.classList.remove('hidden');
  collectionViewModal.classList.add('flex');
}


async function deleteCurrentCollection() {
  if (!currentCollectionId) return;

  const collection = allCollections.find(
    c => c.id === currentCollectionId
  );

  if (!collection) return;

  const confirmed = window.confirm(
    `Delete "${collection.name}"?\n\n` +
    `This will permanently delete the collection and all photos inside it. ` +
    `This cannot be undone.`
  );

  if (!confirmed) return;

  const originalText = deleteCollectionBtn.textContent;

  deleteCollectionBtn.disabled = true;
  deleteCollectionBtn.textContent = 'Deleting...';

  try {
    // Make sure there is an authenticated user
    const {
      data: { user },
      error: userError
    } = await supabaseClient.auth.getUser();

    if (userError || !user) {
      throw new Error('You must be signed in to delete a collection.');
    }

    // Get all photos belonging to this collection
    const { data: photos, error: photosError } = await supabaseClient
      .from(PHOTOS_TABLE)
      .select('id, image_url')
      .eq('collection_id', currentCollectionId);

    if (photosError) {
      throw photosError;
    }

    // Extract Storage paths
    const storagePaths = (photos || [])
      .map(photo => photo.image_url)
      .filter(Boolean);

    // Delete actual image files from Supabase Storage
    if (storagePaths.length > 0) {
      const { error: storageError } = await supabaseClient
        .storage
        .from(STORAGE_BUCKET)
        .remove(storagePaths);

      if (storageError) {
        throw storageError;
      }
    }

    // Delete photo records from database
    const { error: photoDeleteError } = await supabaseClient
      .from(PHOTOS_TABLE)
      .delete()
      .eq('collection_id', currentCollectionId);

    if (photoDeleteError) {
      throw photoDeleteError;
    }

    // Delete collection itself
    const { error: collectionDeleteError } = await supabaseClient
      .from(COLLECTIONS_TABLE)
      .delete()
      .eq('id', currentCollectionId);

    if (collectionDeleteError) {
      throw collectionDeleteError;
    }

    // Update frontend state
    allCollections = allCollections.filter(
      c => c.id !== currentCollectionId
    );

    // Close collection view
    closeCollectionView();

    // Refresh collection grid
    await renderCollectionsGrid();

  } catch (err) {
    console.error('Could not delete collection:', err);

    alert(
      `Could not completely delete "${collection.name}".\n\n` +
      `${err.message || 'Please try again.'}`
    );

  } finally {
    deleteCollectionBtn.disabled = false;
    deleteCollectionBtn.textContent = originalText;
  }
}

function closeCollectionView() {
  collectionViewModal.classList.add('hidden');
  collectionViewModal.classList.remove('flex');
  currentCollectionId = null;
  closeLightbox();
}

async function renderCollectionPhotos(photos) {
  collectionPhotoGrid.innerHTML = '';

  currentDisplayedPhotos = photos.slice();

  if (!currentDisplayedPhotos.length) {
    collectionEmptyMsg.classList.remove('hidden');
    return;
  }

  collectionEmptyMsg.classList.add('hidden');

  for (const [index, p] of currentDisplayedPhotos.entries()) {
    const thumb = document.createElement('button');

    thumb.type = 'button';
    thumb.className = 'photo-thumb glass rounded-xl overflow-hidden';

    const imageUrl = await getPhotoUrl(p.image_url);

    if (!imageUrl) continue;

    thumb.innerHTML = mediaThumbHtml(p.image_url, imageUrl, escapeHtml(p.caption));

    if (isVideoPath(p.image_url)) {
      thumb.setAttribute('aria-label', p.caption ? `Video: ${p.caption}` : 'Video');
      thumb.insertAdjacentHTML('beforeend', '<span class="video-badge" aria-hidden="true">▶</span>');
    }

    thumb.addEventListener('click', () => openLightbox(index));

    collectionPhotoGrid.appendChild(thumb);
  }
}

// Adds a freshly-uploaded photo to in-memory state and re-renders the open
// gallery + the grid card preview, without a full reload.
async function addPhotoToState(photoRow) {
  const collection = allCollections.find(c => c.id === photoRow.collection_id);
  if (!collection) return;
  collection.photos.push(photoRow);

  if (currentCollectionId === photoRow.collection_id) {
    await renderCollectionPhotos(collection.photos);
  }
  await renderCollectionsGrid();
}

// Called by lightbox.js after a caption edit or delete, to keep everything in sync.
async function syncCollectionAfterEdit() {
  const collection = allCollections.find(c => c.id === currentCollectionId);
  if (!collection) return;
  await renderCollectionPhotos(collection.photos);
  await renderCollectionsGrid();
}

document.getElementById('closeCollectionViewModal').addEventListener('click', closeCollectionView);

document.getElementById('toggleAddPhotoPanel').addEventListener('click', () => {
  addPhotoPanel.classList.toggle('hidden');
});

//deleteCollectionBtn.addEventListener('click', deleteCurrentCollection);
deleteCollectionBtn.addEventListener('click', () => {
  alert("Collection deletion has been disabled to protect your memories.");
});

/* ---------- New Collection modal ---------- */
const newCollectionModal = document.getElementById('newCollectionModal');
const newCollectionForm = document.getElementById('newCollectionForm');
const newCollectionError = document.getElementById('newCollectionError');

function openNewCollectionModal() {
  newCollectionModal.classList.remove('hidden');
  newCollectionModal.classList.add('flex');
}
function closeNewCollectionModal() {
  newCollectionModal.classList.add('hidden');
  newCollectionModal.classList.remove('flex');
  newCollectionForm.reset();
  newCollectionError.classList.add('hidden');
}

document.getElementById('openNewCollectionModal').addEventListener('click', openNewCollectionModal);
document.getElementById('closeNewCollectionModal').addEventListener('click', closeNewCollectionModal);
document.getElementById('newCollectionBackdrop').addEventListener('click', closeNewCollectionModal);

newCollectionForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  newCollectionError.classList.add('hidden');

  const name = document.getElementById('collectionName').value.trim();
  if (!name) return;

  const submitBtn = document.getElementById('newCollectionSubmitBtn');
  submitBtn.disabled = true;
  submitBtn.textContent = 'Creating...';

  try {
    const { data: { user } } = await supabaseClient.auth.getUser();

    const { data: inserted, error } = await supabaseClient
      .from(COLLECTIONS_TABLE)
      .insert([{ name, created_by: user.id }])
      .select()
      .single();

    if (error) throw error;

    allCollections.unshift({ ...inserted, photos: [] });
    renderCollectionsGrid();
    closeNewCollectionModal();

    // Immediately open the new (empty) collection so they can add the first photo
    openCollectionView(inserted.id);
  } catch (err) {
    newCollectionError.textContent = err.message || 'Something went wrong — please try again.';
    newCollectionError.classList.remove('hidden');
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = 'Create Collection';
  }
});
