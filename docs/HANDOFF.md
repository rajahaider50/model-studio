# HANDOFF — read this first (for any AI or developer continuing this project)

Project: **Model Studio** — a browser-based 3D model studio. Owner works ONLY from a phone, with zero budget.
Current phase: **Phase 1 complete** (GLB viewer). Next: see `ROADMAP.md`. Feature status: `FEATURES.md`.

## Rules for the next AI (do not break these)
1. **Do not rewrite or "clean up" working code.** Extend it. Change only the files your task needs.
2. **Run before and after every change:** `npm test && npm run typecheck && npm run build`. All must pass. Never hand over code that fails them.
3. **No fake code.** No placeholder functions, no mocked results presented as real. If something is untested, say so.
4. **Add a test for every new logic function** in `src/test/` (vitest). UI logic goes in `src/lib/` or `src/store.ts`, not inside components, so it stays testable.
5. **Zero-cost constraint:** only free tiers, no paid services, no multi-account rotation (it violates provider terms). Prefer client-side processing.
6. **Mobile-first:** every screen must work at 360px wide with touch. Keep tap targets >= 38px. Respect `prefers-reduced-motion`.
7. **Keep the design tokens** in `src/styles.css` (`:root` variables). Do not introduce new colours/fonts casually.
8. **Pin dependency versions.** Do not upgrade `three`, `@react-three/fiber` (v8) or `@react-three/drei` (v9) without a migration task.
9. Keep `vite.config.ts` `base: './'` (needed for GitHub Pages under any repo name).
10. Update `FEATURES.md` (status) and append to the Changelog below when you finish.

## Stack
React 18 + TypeScript + Vite 5 · three 0.169 · @react-three/fiber 8 · @react-three/drei 9 · zustand 5 · lucide-react · @fontsource-variable (Inter, Space Grotesk) · vitest + jsdom.
Hosting: GitHub Pages via `.github/workflows/deploy.yml` (runs tests + build on every push to `main`).

## Architecture
```
src/
  main.tsx            entry, fonts, css
  App.tsx             header, file open/drag-drop, demo loader, toast/loading UI
  store.ts            zustand store: model source, clips, scene settings, signals (resetNonce, captureNonce)
  lib/files.ts        file validation (GLB magic bytes, 100MB limit), formatters
  lib/modelStats.ts   computeStats (tris/verts/materials/bones/animations), computeFit (scale to 2 units, rest on y=0)
  components/Scene.tsx   R3F Canvas: Model (useGLTF + useAnimations), Rig (OrbitControls), Capture (PNG), shadows, grid
  components/Panel.tsx   tabs: Animation / Scene / Details; reset camera; screenshot
  components/ErrorBoundary.tsx  catches loader errors -> toast
public/demo.glb       generated test model (cube, animations "Spin" and "Bob")
src/test/             vitest: lib tests use the real demo.glb; panel tests use jsdom
```
Data flow: file -> `checkModelFile` -> blob URL in store `source` -> `Scene` keyed by url -> `Model` publishes `stats` + `clipNames` to the store -> `Panel` reads the store.

## Known limits / gotchas
- Verified in CI-like checks (typecheck, unit/jsdom tests, production build). **Not verified in a real browser with WebGL** by the author — first on-device run may reveal visual bugs. Fix those minimally.
- Only `.glb` is accepted (a `.gltf` with external files cannot be loaded from a single picked file).
- `<Environment preset>` (drei) and Draco decoders load from public CDNs at runtime → needs internet.
- Skinned-mesh bounding box uses bind pose; fit may be slightly off for some rigs.
- Main JS bundle is ~1.1 MB (three.js). Acceptable now; code-split later if needed.

## Changelog
- 0.1.0 Phase 1: GLB viewer, animations, lighting/exposure/shadow/grid/auto-rotate/backdrop, details panel, PNG screenshot, demo model, tests, Pages workflow.
