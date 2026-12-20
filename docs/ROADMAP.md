# ROADMAP (phased, small steps, all free-tier, phone-friendly)

Status legend: DONE / NEXT / LATER

## Phase 1 — Viewer — DONE
GLB open/drag-drop, orbit, animation clips, lighting, exposure, shadow, grid, backdrop, stats, screenshot, demo, tests, GitHub Pages deploy.

## Phase 2 — Effects & look — NEXT
1. Bloom/glow post-processing (`@react-three/postprocessing`), toggle + intensity.
2. Emissive material editor: list materials from the model, edit colour/emissive intensity/roughness/metalness live.
3. Texture swap: replace a material's base-colour map from a user-picked image.
4. Particle effects (sparkles/aura) attached to the model; presets.
5. Save/load a "look" as JSON (settings only).

## Phase 3 — Character outfits
1. Base-body GLB + separate outfit GLBs sharing one skeleton (same bone names). Outfit picker UI.
2. Hide/show body parts to avoid clipping (mesh-name groups).
3. Shared animation retargeting across outfits.

## Phase 4 — Export
1. Export current model as GLB (three `GLTFExporter`), including applied material edits.
2. OBJ export for Mixamo upload; PNG turntable frames.

## Phase 5 — Image to 3D (free providers)
1. Provider adapter interface in `src/lib/providers/`; first adapter = a Hugging Face Space (Hunyuan3D / TRELLIS) called from the browser or a tiny proxy.
2. Fallback order between legitimate free providers. NO multi-account rotation.

## Phase 6 — Backend & accounts (only when needed)
FastAPI on Railway, Supabase (auth/db), Cloudflare R2 (files). Blender headless cleanup/rigging in a Hugging Face Docker Space.

## Phase 7 — Polish
PWA install, code-splitting, accessibility pass, i18n (Urdu/English).
