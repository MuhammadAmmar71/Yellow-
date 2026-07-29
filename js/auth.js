/* =========================================================
   AUTH — sign in, session state
   ========================================================= */

  //  const authForm = document.getElementById('authForm');
  //  const authError = document.getElementById('authError');
  //  const authSubmitBtn = document.getElementById('authSubmitBtn');
   
  //  console.log('authForm:', authForm);
  //  console.log('authError:', authError);
  //  console.log('authSubmitBtn:', authSubmitBtn);

  const authForm = document.getElementById('authForm');
  const authError = document.getElementById('authError');
  const authSubmitBtn = document.getElementById('authSubmitBtn');

  console.log('========== AUTH DEBUG ==========');
  console.log('authForm:', authForm);
  console.log('authError:', authError);
  console.log('authSubmitBtn:', authSubmitBtn);
  console.log('================================');
   
   authForm.addEventListener('submit', async (e) => {
     e.preventDefault();
   
     authError.classList.add('hidden');
     authError.classList.remove('accent-text');
     authError.classList.add('text-red-300');
   
     const email = document.getElementById('email').value.trim();
     const password = document.getElementById('password').value;
   
     authSubmitBtn.disabled = true;
     authSubmitBtn.textContent = 'Signing in...';
   
     const { data, error } = await supabaseClient.auth.signInWithPassword({
       email,
       password
     });
   
     console.log('LOGIN DATA:', data);
     console.log('LOGIN ERROR:', error);
   
     authSubmitBtn.disabled = false;
     authSubmitBtn.textContent = 'Sign In';
   
     if (error) {
       authError.textContent = error.message;
       authError.classList.remove('hidden');
       return;
     }
   });
   
   
   /* ---------- Sign out ---------- */
   
   document.getElementById('signOutBtn').addEventListener('click', async () => {
     const { error } = await supabaseClient.auth.signOut();
   
     if (error) {
       console.error('Sign out error:', error);
     }
   });
   
   
   /* ---------- Show login / website ---------- */
   
   function toggleAuthUI(isLoggedIn) {
     const loginOverlay = document.getElementById('loginOverlay');
     const mainSite = document.getElementById('mainSite');
   
     loginOverlay.classList.toggle('hidden', isLoggedIn);
     mainSite.classList.toggle('hidden', !isLoggedIn);
   }
   
   
   /* ---------- Check existing session on page load ---------- */
   
   (async () => {
     const {
       data: { session },
       error
     } = await supabaseClient.auth.getSession();
   
     if (error) {
       console.error('Session check error:', error);
       toggleAuthUI(false);
       authInitialized = true;
       return;
     }
   
     toggleAuthUI(!!session);
   
     if (session) {
       await loadMemories();
     }
   
     authInitialized = true;
   })();
   
   
   /* ---------- Listen for authentication changes ---------- */
   
   supabaseClient.auth.onAuthStateChange((_event, session) => {
   
     // The initial session is handled above by getSession()
     if (!authInitialized) return;
   
     toggleAuthUI(!!session);
   
     if (session) {
       loadMemories();
     }
   });
   
   
   /* ---------- Audio banner dismiss ---------- */
   
   document.getElementById('closeAudioBar').addEventListener('click', () => {
     document.getElementById('audioBar').classList.add('hidden');
   });