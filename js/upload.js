/* =========================================================
   UPLOAD — add a photo or video to whichever collection is currently open
   ========================================================= */

   document.getElementById('addPhotoForm').addEventListener('submit', async (e) => {
    e.preventDefault();
  
    const errEl = document.getElementById('uploadError');
    errEl.classList.add('hidden');
  
    if (!currentCollectionId) {
      errEl.textContent = 'No collection is open — this should not happen.';
      errEl.classList.remove('hidden');
      return;
    }
  
    const fileInput = document.getElementById('memoryPhoto');
    const file = fileInput.files[0];
    const caption = document.getElementById('memoryCaption').value.trim();
  
    if (!file) return;
  
    const submitBtn = document.getElementById('uploadSubmitBtn');
    submitBtn.disabled = true;
    submitBtn.textContent = 'Uploading...';
  
    try {
      // Make sure the user is authenticated
      const {
        data: { user },
        error: userError
      } = await supabaseClient.auth.getUser();
  
      if (userError || !user) {
        throw new Error('You must be signed in to upload.');
      }
  
      // Create a unique storage path
      let safeFileName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');

      // The gallery recognises videos by file extension, so make sure there is one
      if (file.type.startsWith('video/') && !isVideoPath(safeFileName)) {
        safeFileName += '.mp4';
      }

      const filePath = `${user.id}/${currentCollectionId}/${Date.now()}-${safeFileName}`;
  
      // Upload to PRIVATE bucket
      const { error: uploadErr } = await supabaseClient
        .storage
        .from(STORAGE_BUCKET)
        .upload(filePath, file);
  
      if (uploadErr) throw uploadErr;
  
      // Store the PRIVATE STORAGE PATH, NOT a public URL
      const image_url = filePath;
  
      // Insert metadata into database
      const { data: inserted, error: insertErr } = await supabaseClient
        .from(PHOTOS_TABLE)
        .insert([{
          collection_id: currentCollectionId,
          caption,
          image_url,
          uploaded_by: user.id
        }])
        .select()
        .single();
  
      if (insertErr) {
        // If database insertion fails, remove the uploaded file
        await supabaseClient
          .storage
          .from(STORAGE_BUCKET)
          .remove([filePath]);
  
        throw insertErr;
      }
  
      addPhotoToState(inserted);
  
      // Reset form
      fileInput.value = '';
      document.getElementById('memoryCaption').value = '';
  
    } catch (err) {
      const tooLarge = /maximum allowed size/i.test(err.message || '');
      errEl.textContent = tooLarge
        ? `This file is too large to upload (${(file.size / 1024 / 1024).toFixed(1)} MB). Try a shorter or compressed video.`
        : err.message || 'Something went wrong — please try again.';
      errEl.classList.remove('hidden');
  
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = 'Add';
    }
  });