# Phase 4 & 5 Guide — Export & Free Image-to-3D (GitHub / Browser)

This guide explains how to use **Phase 4 (Export)** and **Phase 5 (Image-to-3D)** in Model Studio, plus what optional free setup you may want if a public Hugging Face Space blocks browser requests (CORS) or hits free ZeroGPU limits.

---

## Phase 4 — Export

Open the **Export** tab after loading any model (`.glb`, `.gltf`, or `.zip`):

1. **Export GLB (`GLTFExporter`)**
   - Includes live **material edits** (base color, emissive, roughness, metalness, opacity), swapped textures, visible **outfits**, and optional **animation clips**.
   - Toggle **Visible only** on to skip hidden body parts (prevents clipping geometry in the exported file).
2. **Export OBJ (Mixamo)**
   - Exports clean ASCII Wavefront `.obj` geometry (respects **Visible only**) so you can upload straight to [Mixamo](https://www.mixamo.com/) for auto-rigging.
3. **PNG Turntable (ZIP)**
   - Choose `4`, `8`, `12`, `16`, or `24` frames around 360° and resolution (`512`, `768`, or `1024` px).
   - Model Studio renders each angle (including Bloom if enabled) and packs every PNG into a single `.zip` file (`src/lib/zipWrite.ts`, zero extra dependencies).

---

## Phase 5 — Image to 3D (Free Providers Only)

Open the **3D Gen** tab:

1. Pick a clean **reference image** (`.png`, `.jpg`, or `.webp` — plain background, even lighting, full body or object works best).
2. Built-in free public Hugging Face Space fallback order:
   1. **Hunyuan3D-2** (`tencent/Hunyuan3D-2`) — best character/object detail
   2. **TRELLIS** (`trellis-community/TRELLIS`) — textured PBR assets
   3. **TripoSR** (`stabilityai/TripoSR`) — fastest reconstruction
   4. **InstantMesh** (`TencentARC/InstantMesh`) — multi-view mesh reconstruction
3. Click **Generate 3D**. Model Studio tries each enabled Space sequentially via the modern Gradio 4/5 API (`/gradio_api/info` → `/gradio_api/upload` → `/gradio_api/call/<api_name>` → SSE stream → GLB download).
   - When a `.glb` succeeds, it opens **automatically** in the 3D viewer and offers a **Download GLB** button.
   - Zero multi-account rotation is used.

### What if a Space fails with CORS or ZeroGPU quota?

Because public Hugging Face Spaces run on free shared hardware, two things can happen:

1. **Free GPU quota / Auth required (`HTTP 401 / 403 / 429`)**
   - Create a free Hugging Face account → **Settings → Access Tokens → New Read Token**.
   - Paste it in **3D Gen → Advanced → HF token**.
   - Security note: the token is held **in memory only** — it is never saved to `localStorage`, never logged, and never committed to GitHub.
   - Alternatively, tap the **external link icon** next to any provider to open the official Space in a new tab, generate the `.glb` there, and open it in Model Studio.

2. **Browser CORS error (`Failed to fetch`)**
   - Some Spaces block direct cross-origin browser requests. If you want one-click browser generation to work reliably, you can deploy a tiny **free Cloudflare Worker** proxy (100,000 requests/day free tier) using this allowlisted template:

```js
// Cloudflare Worker (free tier) — allowlists *.hf.space ONLY
export default {
  async fetch(request) {
    const origin = request.headers.get('Origin') || '*';
    const cors = {
      'Access-Control-Allow-Origin': origin,
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Accept, X-HF-Authorization',
    };
    if (request.method === 'OPTIONS') return new Response(null, { headers: cors });

    const targetRaw = new URL(request.url).searchParams.get('url');
    if (!targetRaw) return new Response('Missing url', { status: 400, headers: cors });

    const target = new URL(targetRaw);
    if (target.protocol !== 'https:' || !target.hostname.endsWith('.hf.space')) {
      return new Response('Forbidden host', { status: 403, headers: cors });
    }

    const fwdHeaders = new Headers();
    for (const key of ['content-type', 'accept', 'x-hf-authorization']) {
      const v = request.headers.get(key);
      if (v) fwdHeaders.set(key, v);
    }

    const res = await fetch(target.toString(), {
      method: request.method,
      headers: fwdHeaders,
      body: request.method === 'GET' ? undefined : request.body,
    });
    const out = new Response(res.body, res);
    for (const [k, v] of Object.entries(cors)) out.headers.set(k, v);
    return out;
  },
};
```

   - Paste your Worker HTTPS URL into **3D Gen → Advanced → CORS proxy**.
   - **Never** hardcode your Hugging Face token inside the Worker source code or inside GitHub.

3. **Custom Space URL**
   - You can point **3D Gen → Advanced → Custom Space** to your own duplicated Hugging Face Space (must be `https://...hf.space`).

---

## Deploying updates to GitHub Pages

```bash
cd ~/model-studio
git add .
git commit -m "Phase 4 & 5: export (GLB/OBJ/turntable) and free Image-to-3D providers"
git push
```

The GitHub Actions workflow runs `npm test && npm run build` automatically and updates your live GitHub Pages URL.
