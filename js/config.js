/* =========================================================
   CONFIG — put your Supabase credentials here, nowhere else.

   Where to find them:
   Supabase Dashboard -> your project -> Settings -> API
     - "Project URL"        -> SUPABASE_URL
     - "anon public" key    -> SUPABASE_ANON_KEY
   ========================================================= */

const SUPABASE_URL = "https://yxianxnboehpzhykmfjq.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_ApN9YtPjYjZoxQKu7SpYCQ_SDGvBXca";

// Storage bucket for photos (already created in Supabase Storage, set to Public)
const STORAGE_BUCKET = "friendship-photos";

// Table for collections (columns: id, name text, created_by text, created_at)
const COLLECTIONS_TABLE = "collections";

// Table for individual photos (columns: id, collection_id int8/uuid references collections.id,
// caption text, image_url text, uploaded_by text, created_at)
const PHOTOS_TABLE = "photos";

// Single shared client used by every other script on the page
const supabaseClient = supabase.createClient(
  SUPABASE_URL,
  SUPABASE_ANON_KEY,
  {
    auth: {
      persistSession: false
    }
  }
);