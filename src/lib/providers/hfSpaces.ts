import { runGradioSpace } from './gradioClient'
import { validateHttpsUrl } from './urlSafety'
import type { ImageTo3DProvider } from './types'

function makeHfProvider(cfg: Omit<ImageTo3DProvider, 'generate'>): ImageTo3DProvider {
  return {
    ...cfg,
    generate(req) {
      return runGradioSpace(this, req, 1, 1)
    },
  }
}

/**
 * Legitimate free public Hugging Face Space adapters.
 * Ordered best-quality -> fastest fallback. NO multi-account rotation.
 */
export const HF_SPACE_PROVIDERS: ImageTo3DProvider[] = [
  makeHfProvider({
    id: 'hunyuan3d',
    name: 'Hunyuan3D-2',
    spaceId: 'tencent/Hunyuan3D-2',
    spaceUrl: 'https://huggingface.co/spaces/tencent/Hunyuan3D-2',
    apiBaseUrl: 'https://tencent-hunyuan3d-2.hf.space',
    description: 'High-detail character & object GLB generation (Tencent ZeroGPU).',
    outputFormat: 'glb',
    preferredEndpoints: ['generation_all', 'shape_generation'],
    supportsToken: true,
  }),
  makeHfProvider({
    id: 'trellis',
    name: 'TRELLIS',
    spaceId: 'trellis-community/TRELLIS',
    spaceUrl: 'https://huggingface.co/spaces/trellis-community/TRELLIS',
    apiBaseUrl: 'https://trellis-community-trellis.hf.space',
    description: 'Clean textured PBR GLB assets from a single reference photo.',
    outputFormat: 'glb',
    preferredEndpoints: ['image_to_3d', 'generate_and_extract_glb', 'extract_glb'],
    supportsToken: true,
  }),
  makeHfProvider({
    id: 'triposr',
    name: 'TripoSR',
    spaceId: 'stabilityai/TripoSR',
    spaceUrl: 'https://huggingface.co/spaces/stabilityai/TripoSR',
    apiBaseUrl: 'https://stabilityai-triposr.hf.space',
    description: 'Fast feed-forward 3D mesh reconstruction (Stability AI & Tripo).',
    outputFormat: 'glb',
    preferredEndpoints: ['generate', 'run'],
    supportsToken: true,
  }),
  makeHfProvider({
    id: 'instantmesh',
    name: 'InstantMesh',
    spaceId: 'TencentARC/InstantMesh',
    spaceUrl: 'https://huggingface.co/spaces/TencentARC/InstantMesh',
    apiBaseUrl: 'https://tencentarc-instantmesh.hf.space',
    description: 'Multi-view reconstruction producing clean GLB/OBJ meshes.',
    outputFormat: 'glb',
    preferredEndpoints: ['make3d', 'generate_mvs', 'generate_images'],
    supportsToken: true,
  }),
]

/** Builds a validated custom Hugging Face Space provider adapter (HTTPS only, no private hosts). */
export function createCustomSpaceProvider(rawApiUrl: string, displayName = 'Custom Space'): ImageTo3DProvider {
  const check = validateHttpsUrl(rawApiUrl, 'Custom Space URL')
  if (!check.ok) throw new Error(check.reason)
  return makeHfProvider({
    id: 'custom',
    name: displayName.trim() || 'Custom Space',
    spaceId: 'custom',
    spaceUrl: check.url,
    apiBaseUrl: check.url,
    description: 'User-supplied Gradio Hugging Face Space endpoint.',
    outputFormat: 'glb',
    preferredEndpoints: ['generation_all', 'shape_generation', 'image_to_3d', 'generate', 'predict'],
    supportsToken: true,
  })
}
