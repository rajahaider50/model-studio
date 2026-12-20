# FEATURE LIST (source of truth for status; update when you ship)

| Feature | Status | Where |
|---|---|---|
| Open .glb (button, drag-drop) | DONE | App.tsx, lib/files.ts |
| File validation (ext, GLB magic, 100 MB, empty) | DONE | lib/files.ts |
| Demo model | DONE | public/demo.glb |
| Orbit / pinch / pan camera, damping | DONE | Scene.tsx Rig |
| Auto-fit and ground placement | DONE | lib/modelStats.ts computeFit |
| Animation clip select, play/pause, speed, crossfade | DONE | Scene.tsx Model, Panel.tsx |
| Lighting presets (6), exposure | DONE | store.ts, Scene.tsx |
| Contact shadow, grid, auto-rotate, 4 backdrops | DONE | Scene.tsx, Panel.tsx |
| Details: size, tris, verts, meshes, materials, textures, bones | DONE | lib/modelStats.ts, Panel.tsx |
| PNG screenshot | DONE | Scene.tsx Capture |
| Reset camera | DONE | store.ts resetNonce |
| Error handling (bad file / load failure) | DONE | ErrorBoundary.tsx, App.tsx toast |
| Unit + jsdom tests (9) | DONE | src/test |
| GitHub Pages auto-deploy | DONE | .github/workflows/deploy.yml |
| Bloom / glow | TODO (Phase 2) | |
| Material editor | TODO (Phase 2) | |
| Texture swap | TODO (Phase 2) | |
| Particles | TODO (Phase 2) | |
| Outfit system | TODO (Phase 3) | |
| GLB / OBJ export | TODO (Phase 4) | |
| Image-to-3D | TODO (Phase 5) | |
| Accounts / storage | TODO (Phase 6) | |
