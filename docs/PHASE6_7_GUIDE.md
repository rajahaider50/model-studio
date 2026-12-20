# Phase 6 & 7 Guide — Backend, Cloud Storage, Blender Docker Space, PWA & i18n

Model Studio works **100% locally with zero accounts** when service URLs are left blank.
When you want cloud accounts, project saving, or headless Blender cleanup, connect any combination of the **free-tier** services below.

---

## Editable Files Quick Map

| Purpose | File to Edit | Notes |
|---|---|---|
| Frontend default service URLs | `src/config/services.ts` | Reads `VITE_*` env vars (leave blank for local mode) |
| Frontend env template | `.env.example` | Copy to `.env` locally, or set as GitHub Actions repository variables |
| Backend env template | `backend/.env.example` | Copy to Railway **Variables** tab (never commit secrets!) |
| FastAPI Backend (Railway) | `backend/app.py`, `backend/config.py` | Auth JWT verification, R2 presigned URLs, Supabase CRUD, Blender proxy |
| Supabase SQL schema & RLS | `supabase/schema.sql` | Paste into Supabase SQL Editor once |
| Blender headless Docker Space | `blender-space/process_model.py`, `blender-space/server.py` | Upload `blender-space/` contents to a Hugging Face Docker Space |
| English & Urdu translations | `src/lib/i18n.ts` | Full `en` / `ur` dictionary with RTL direction helper |
| PWA manifest & code-splitting | `vite.config.ts` | `VitePWA` manifest, icons, workbox precaching, Rollup `manualChunks` |
| PWA icons | `public/icon.svg`, `public/pwa-*.png`, `public/apple-touch-icon.png` | Separate `any` and `maskable` icons |
| Cloud UI tab | `src/components/CloudTab.tsx` | Connection editor (in-memory), Sign In/Up, R2 save/load/delete, Blender cleanup |
| Cloud API client | `src/lib/cloud.ts` | HTTPS-validated REST client (no heavy SDKs in frontend bundle) |

> **Security Rule:** NEVER put private keys (`SUPABASE_SERVICE_ROLE_KEY`, `R2_SECRET_ACCESS_KEY`, `R2_ACCESS_KEY_ID`, `BLENDER_API_TOKEN`) inside `src/config/services.ts`, `.env` `VITE_*` variables, or GitHub commits. Private keys go ONLY in Railway Variables or Hugging Face Space Secrets.

---

## 1. Supabase (Free Tier — Auth & Database)

1. Create a free project at `https://supabase.com`.
2. Open **SQL Editor** → paste the contents of `supabase/schema.sql` → click **Run**.
   - Creates `public.projects` and `public.looks` with strict Row Level Security (`auth.uid() = user_id`).
3. Open **Project Settings → API** and copy:
   - **Project URL** → `VITE_SUPABASE_URL` (frontend) & `SUPABASE_URL` (Railway)
   - **anon public key** → `VITE_SUPABASE_ANON_KEY` (frontend) & `SUPABASE_ANON_KEY` (Railway)

---

## 2. Cloudflare R2 (Free Tier — 10 GB Model Storage)

1. Open Cloudflare Dashboard → **R2 Object Storage** → **Create bucket** (e.g., `model-studio-files`).
2. Add a CORS policy on the bucket allowing your frontend origin (`https://YOUR_USER.github.io` or `http://localhost:3000`) with methods `GET`, `PUT`, `HEAD` and header `Content-Type`.
3. Create an **R2 API Token** with **Object Read & Write** scoped to your bucket.
4. Put these values in **Railway Variables** (`backend/.env.example`):
   - `R2_ACCOUNT_ID`
   - `R2_ACCESS_KEY_ID`
   - `R2_SECRET_ACCESS_KEY`
   - `R2_BUCKET`
   - `R2_MAX_UPLOAD_BYTES` (optional; defaults to `629145600` = 600 MB)

The endpoint URL (`https://{R2_ACCOUNT_ID}.r2.cloudflarestorage.com`) is derived automatically. All object keys are strictly scoped server-side to `users/{user_id}/...`. Deleting a project also removes its object from R2.

---

## 3. Railway FastAPI Backend

1. Push this repository to GitHub.
2. In Railway (`https://railway.app`), create a new project from your repo and set **Root Directory** to `backend`.
3. Railway automatically detects `backend/Dockerfile` and `backend/railway.json`.
4. Add environment variables from `backend/.env.example`:
   - `ALLOWED_ORIGINS` = `https://YOUR_USER.github.io,http://localhost:3000`
   - `SUPABASE_URL`, `SUPABASE_ANON_KEY`
   - `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET`
   - `BLENDER_SPACE_URL` (optional) and `BLENDER_API_TOKEN` (optional)
5. Deploy and copy the generated HTTPS URL (e.g., `https://model-studio-api.up.railway.app`) into `VITE_API_BASE_URL` or paste it directly into the **Cloud** tab in the app.
6. Test health with `GET https://<your-api>/health`.

---

## 4. Hugging Face Docker Space (Headless Blender Cleanup)

1. Create a new **Space** on `https://huggingface.co/new-space` → SDK: **Docker** → Hardware: **CPU basic (Free)**.
2. Upload all files inside `blender-space/`:
   - `Dockerfile`, `requirements.txt`, `server.py`, `process_model.py`, `README.md`
3. Optional security & CORS variables in the Hugging Face Space settings:
   - Add Space Secret `BLENDER_API_TOKEN` if calling via Railway backend proxy.
   - If you want to call the Space **directly from the browser's Cloud tab**, leave `BLENDER_API_TOKEN` unset, set `ALLOWED_ORIGINS` (e.g. `https://YOUR_USER.github.io,http://localhost:3000`), and paste the Space HTTPS URL into `VITE_BLENDER_SPACE_URL` (or **Cloud → Blender Space**).
4. Supported operations in `blender-space/process_model.py`:
   - Import `.glb`, `.gltf`, `.obj`
   - Merge duplicate vertices (`remove_doubles`)
   - Recalculate outward normals
   - Optional decimate modifier (`0.1` – `1.0`)
   - Center X/Z and place bottom at `Z = 0`
   - Export optimized binary `.glb`

---

## 5. Connecting Frontend Defaults (Optional)

### Local development
Copy `.env.example` to `.env` and fill in the HTTPS URLs you created:
```env
VITE_API_BASE_URL=https://your-api.up.railway.app
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_ANON_KEY=your-public-anon-key
VITE_BLENDER_SPACE_URL=https://your-user-blender.hf.space
```

### GitHub Pages (`.github/workflows/deploy.yml`)
Add the same `VITE_*` keys under **GitHub Repo → Settings → Secrets and variables → Actions → Variables** so they are injected during the build step (or edit `src/config/services.ts`).

---

## 6. Phase 7 Features — PWA, i18n, Code-Splitting, Accessibility

- **PWA Install:**
  - Android / Desktop Chrome / Edge: click the **Install** button in the top header.
  - iPhone / iPad Safari: click **Install** to see the step-by-step **Add to Home Screen** guide.
  - Automatically hides once launched as an installed standalone app.
  - Static offline banner informs users when offline; local 3D viewing and export continue working.
- **Language (English / Urdu RTL):**
  - Click **اردو / EN** in the header to toggle between LTR English and RTL Urdu.
  - Only the language code (`'en' | 'ur'`) is saved in `localStorage`.
  - Add or edit translations in `src/lib/i18n.ts`.
- **Code-Splitting:**
  - Heavy panel tabs (`ExportTab`, `GenerateTab`, `CloudTab`) load lazily via `React.lazy`.
  - Rollup `manualChunks` in `vite.config.ts` separates `three-core`, `r3f-drei`, and `react-vendor`.
- **Accessibility:**
  - Skip-to-controls link, full ARIA `role="tablist"` / `aria-controls` / `aria-labelledby`, keyboard arrow navigation (`ArrowLeft`, `ArrowRight`, `Home`, `End`, RTL-aware), `aria-live="polite"` status announcements, `>= 38px` tap targets, and `prefers-reduced-motion` support.

---

## Honest Verification Status
- **Verified locally:** TypeScript typecheck, Vitest suite (including `i18n` & `cloud` client unit tests with mocked `fetch`), Vite + Workbox production build, and Python `py_compile` syntax checks for `backend/` and `blender-space/`.
- **Requires your own accounts:** Live Supabase Auth/RLS, live Cloudflare R2 uploads, live Railway deployment, and live Hugging Face Blender Docker Space execution cannot be tested without your personal credentials and deployed URLs.
