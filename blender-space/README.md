---
title: Model Studio Blender Worker
emoji: 🧊
colorFrom: purple
colorTo: green
sdk: docker
app_port: 7860
pinned: false
---

# Model Studio — Blender Headless Worker

Uploads a `.glb` / `.gltf` / `.obj`, runs headless Blender (`process_model.py`) to merge duplicate vertices, recalculate normals, optionally decimate polygons, center & ground the model, and returns a clean `.glb`.

## Optional Space Secrets
- `BLENDER_API_TOKEN` — set a strong token so only your FastAPI backend can call `/process`.
- `ALLOWED_ORIGINS` — comma-separated origins (e.g. `https://your-username.github.io`) if called directly from a browser.
