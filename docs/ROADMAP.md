# ROADMAP (phased, small steps, all free-tier, phone-friendly)

Status legend: DONE / NEXT / LATER

## Phase 1 — Viewer — DONE
GLB open/drag-drop, orbit, animation clips, lighting, exposure, shadow, grid, backdrop, stats, screenshot, demo, tests, GitHub Pages deploy.

## Phase 1b — Files & full screen — DONE
ZIP / .gltf opening, big files, automatic texture matching, full screen viewer.

## Phase 2 — Effects & look — DONE
Bloom (three's own EffectComposer, no new dependency), material editor, texture swap, particles (4 presets), look save/load, wireframe.

## Phase 3 — Character outfits — DONE
1. Base-body GLB + separate outfit GLBs sharing one skeleton (same bone names). Outfit picker UI.
2. Hide/show body parts to avoid clipping (mesh-name groups + individual mesh toggles).
3. Shared animation retargeting across outfits (exact, normalized, Mixamo, and Blender `.L`/`.R` names).

## Phase 4 — Export — DONE
1. Export current model as GLB (three `GLTFExporter`), including applied material edits, textures, outfits, and optional animations.
2. OBJ export for Mixamo upload; PNG turntable frames bundled into a ZIP.

## Phase 5 — Image to 3D (free providers) — DONE
1. Provider adapter interface in `src/lib/providers/`; zero-dependency Gradio 4/5 REST+SSE client for Hugging Face Spaces (`Hunyuan3D-2`, `TRELLIS`, `TripoSR`, `InstantMesh`, + custom HTTPS Space).
2. Sequential fallback order between legitimate free providers. Optional memory-only HF token & user-owned HTTPS CORS proxy. NO multi-account rotation.

## Phase 6 — Backend & accounts — DONE
FastAPI on Railway (`backend/`), Supabase auth & RLS schema (`supabase/schema.sql`), Cloudflare R2 presigned uploads/downloads, headless Blender cleanup Docker Space (`blender-space/`), frontend `src/config/services.ts`, `src/lib/cloud.ts`, and `CloudTab.tsx` (optional; blank URLs keep local mode).

## Phase 7 — Polish — DONE
PWA install (`vite-plugin-pwa`, custom icons, `PWAInstallButton`, iOS guide, static `OfflineBanner`), code-splitting (`React.lazy` tabs + Rollup `manualChunks`), accessibility pass (skip link, RTL-aware keyboard tablist, ARIA wiring, `aria-live`), and i18n (English LTR / Urdu RTL in `src/lib/i18n.ts`).
