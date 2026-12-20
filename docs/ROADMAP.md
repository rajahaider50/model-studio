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
3. Shared animation retargeting across outfits (supports exact, normalized, Mixamo, and Blender `.L`/`.R` names).

## Phase 4 — Export — NEXT
1. Export current model as GLB (three `GLTFExporter`), including applied material edits.
2. OBJ export for Mixamo upload; PNG turntable frames.

## Phase 5 — Image to 3D (free providers)
1. Provider adapter interface in `src/lib/providers/`; first adapter = a Hugging Face Space (Hunyuan3D / TRELLIS) called from the browser or a tiny proxy.
2. Fallback order between legitimate free providers. NO multi-account rotation.

## Phase 6 — Backend & accounts (only when needed)
FastAPI on Railway, Supabase (auth/db), Cloudflare R2 (files). Blender headless cleanup/rigging in a Hugging Face Docker Space.

## Phase 7 — Polish
PWA install, code-splitting, accessibility pass, i18n (Urdu/English).
