/**
 * Editable service connection defaults for Model Studio (Phase 6).
 *
 * Leave these blank to run 100% locally / offline with zero external accounts.
 * To connect your own free-tier services, set VITE_* values in `.env` (or GitHub Actions
 * repository variables) — NEVER put private secrets (R2 keys, service_role key) here.
 */
export interface CloudServiceConfig {
  /** Railway FastAPI backend URL, e.g. https://model-studio-api.up.railway.app */
  apiBaseUrl: string
  /** Supabase project URL, e.g. https://xxxx.supabase.co */
  supabaseUrl: string
  /** Supabase public anon key (safe for browser when RLS is enabled) */
  supabaseAnonKey: string
  /** Optional Hugging Face Docker Space running blender-space/server.py */
  blenderSpaceUrl: string
}

export const DEFAULT_SERVICE_CONFIG: CloudServiceConfig = {
  apiBaseUrl: (import.meta.env.VITE_API_BASE_URL ?? '').trim(),
  supabaseUrl: (import.meta.env.VITE_SUPABASE_URL ?? '').trim(),
  supabaseAnonKey: (import.meta.env.VITE_SUPABASE_ANON_KEY ?? '').trim(),
  blenderSpaceUrl: (import.meta.env.VITE_BLENDER_SPACE_URL ?? '').trim(),
}
