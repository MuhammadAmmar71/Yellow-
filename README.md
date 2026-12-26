# 15 Years of Stars & Memories

## File structure
```
index.html          Page markup, loads css/ and js/ files
css/styles.css       All styling (bright "Yellow" gold/indigo palette, glitter + starfield animations)
js/config.js         <-- YOUR SUPABASE URL + ANON KEY GO HERE (only here)
js/starfield.js      Background stars + glitter sparkle particles
js/auth.js           Sign in / sign up / session handling
js/collections.js    Create collections, render the collection grid, open a collection to view its photos
js/upload.js         Adds a photo or video into whichever collection is currently open
```

## Data model
Instead of a fixed year-by-year timeline, memories live in named **collections**
that either of you can create anytime, and add photos to whenever you want.

- **collections** — one row per named collection (e.g. "Our First Road Trip")
- **photos** — one row per photo or video (told apart by file extension), linked to a collection via `collection_id`

## Setup steps

1. **Supabase credentials** — open `js/config.js` and replace:
   - `SUPABASE_URL` with your Project URL
   - `SUPABASE_ANON_KEY` with your anon public key

   Both are in Supabase Dashboard → your project → Settings → API.

2. **Storage bucket** — in Supabase Storage, create a bucket named `memory-photos`
   (or edit `STORAGE_BUCKET` in `config.js` to match a different name). Set it to **Public**.

   **Videos:** uploads are limited by the bucket's *file size limit* and the project-wide
   limit in Storage settings (50 MB max on the Supabase free plan). If the bucket restricts
   *allowed MIME types*, include `video/*` as well as `image/*`. MP4 (H.264) plays everywhere;
   some other formats may not play in every browser.

3. **Database tables** — in the Table Editor, create:

   **`collections`**
   - `id` (int8, primary key, auto)
   - `name` (text)
   - `created_by` (text)
   - `created_at` (timestamptz, default now())

   **`photos`**
   - `id` (int8, primary key, auto)
   - `collection_id` (int8, foreign key → collections.id)
   - `caption` (text)
   - `image_url` (text)
   - `uploaded_by` (text)
   - `created_at` (timestamptz, default now())

4. **Row Level Security** — enable RLS on both `collections` and `photos`, and add
   policies allowing any authenticated user to `select` and `insert` on both tables.
   This is what makes creating collections and adding photos two-way between both of you.

5. **Spotify embed** — you do not need a Spotify account connected to the site.
   In the Spotify app or web player: open the song → **Share** → **Embed track** →
   copy the `src` URL from the generated `<iframe>` and paste it into the iframe
   `src` attribute in `index.html` (audio bar section).

## Running it
Serve the folder with any static server, e.g.:
```bash
python3 -m http.server 5500
```
Then open `http://localhost:5500`. No build step required.

## Testing checklist before deploying
- Sign up / sign in with a test account
- Click "+ New Collection", name one, confirm it opens automatically and empty
- Add a photo with a caption inside it, confirm it appears instantly
- Refresh the page, sign in again — collection and photo should persist
- Sign up as a second account (your friend) and confirm they can also create
  collections and add photos — this confirms your RLS policies are correct
- Resize to mobile width and confirm the grid stacks to a single column
