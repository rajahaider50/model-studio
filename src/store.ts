import { create } from 'zustand'
import type { ModelStats } from './lib/modelStats'
import {
  BACKGROUNDS, ENV_PRESETS, PARTICLE_PRESETS, type EnvPreset, type MaterialEdit, type ParticlePreset, type TextureSlot,
} from './lib/constants'
import type { MaterialInfo } from './lib/materialEdit'
import type { ImageAsset } from './lib/bundle'
import type { Bounds } from './lib/particles'
import type { Look } from './lib/look'

export { BACKGROUNDS, ENV_PRESETS }
export type { EnvPreset, ParticlePreset, MaterialInfo, ImageAsset }

export interface ModelSource {
  url: string
  name: string
  bytes: number
  revoke: boolean // true when url is a blob: URL we must release
  extraUrls?: string[] // more blob: URLs (glTF buffers, textures) released together with url
  assets?: ImageAsset[] // images that came with the model (ZIP / multi-file)
}

export type FullscreenMode = 'off' | 'native' | 'css'
export type TextureAssign = Record<string, Partial<Record<TextureSlot, string>>>

export interface ParticleSettings { preset: ParticlePreset; count: number; size: number; speed: number; color: string }

interface State {
  source: ModelSource | null
  error: string | null
  notice: string | null
  loading: boolean
  stats: ModelStats | null
  bounds: Bounds
  // animation
  clipNames: string[]
  activeClip: string | null
  playing: boolean
  speed: number
  // scene
  env: EnvPreset
  exposure: number
  shadows: boolean
  grid: boolean
  autoRotate: boolean
  background: string
  wireframe: boolean
  // effects
  bloom: boolean
  bloomStrength: number
  bloomRadius: number
  bloomThreshold: number
  particles: ParticleSettings
  // materials
  materials: MaterialInfo[]
  materialEdits: Record<string, MaterialEdit>
  textureAssign: TextureAssign
  assets: ImageAsset[]
  // viewer
  fullscreen: FullscreenMode
  // signals
  resetNonce: number
  captureNonce: number
  zoomNonce: number
  zoomDir: 'in' | 'out'

  setSource: (s: ModelSource | null) => void
  setError: (e: string | null) => void
  setNotice: (n: string | null) => void
  setLoading: (v: boolean) => void
  setStats: (s: ModelStats | null) => void
  setBounds: (b: Bounds) => void
  setClips: (names: string[]) => void
  setActiveClip: (n: string) => void
  setPlaying: (v: boolean) => void
  setMaterials: (m: MaterialInfo[]) => void
  editMaterial: (key: string, patch: MaterialEdit) => void
  resetMaterial: (key: string) => void
  assignTexture: (key: string, slot: TextureSlot, assetName: string | null) => void
  setTextureAssign: (a: TextureAssign) => void
  addAsset: (name: string, url: string) => string
  applyLook: (look: Look) => void
  set: (patch: Partial<State>) => void
  resetView: () => void
  requestCapture: () => void
  zoom: (dir: 'in' | 'out') => void
}

function releaseUrls(s: ModelSource | null, assets: ImageAsset[]) {
  if (s?.revoke) URL.revokeObjectURL(s.url)
  for (const u of s?.extraUrls ?? []) URL.revokeObjectURL(u)
  for (const a of assets) URL.revokeObjectURL(a.url)
}

export const useStore = create<State>((set, get) => ({
  source: null, error: null, notice: null, loading: false, stats: null, bounds: { height: 1, radius: 0.5 },
  clipNames: [], activeClip: null, playing: true, speed: 1,
  env: 'studio', exposure: 1, shadows: true, grid: true, autoRotate: false,
  background: BACKGROUNDS[0].value, wireframe: false,
  bloom: false, bloomStrength: 0.6, bloomRadius: 0.4, bloomThreshold: 0.9,
  particles: { preset: 'off', count: 400, size: 0.06, speed: 1, color: PARTICLE_PRESETS[1].color },
  materials: [], materialEdits: {}, textureAssign: {}, assets: [],
  fullscreen: 'off',
  resetNonce: 0, captureNonce: 0, zoomNonce: 0, zoomDir: 'in',

  setSource: (s) => {
    const st = get()
    releaseUrls(st.source, st.assets)
    set({
      source: s, error: null, notice: null, stats: null, clipNames: [], activeClip: null, playing: true, loading: !!s,
      materials: [], materialEdits: {}, textureAssign: {}, assets: s?.assets ?? [],
    })
  },
  setError: (error) => set({ error, loading: false }),
  setNotice: (notice) => set({ notice }),
  setLoading: (loading) => set({ loading }),
  setStats: (stats) => set({ stats, loading: false }),
  setBounds: (bounds) => set({ bounds }),
  setClips: (names) => set({ clipNames: names, activeClip: names[0] ?? null, playing: true }),
  setActiveClip: (activeClip) => set({ activeClip, playing: true }),
  setPlaying: (playing) => set({ playing }),
  setMaterials: (materials) => set({ materials }),
  editMaterial: (key, patch) => set((s) => ({ materialEdits: { ...s.materialEdits, [key]: { ...s.materialEdits[key], ...patch } } })),
  resetMaterial: (key) => set((s) => {
    const edits = { ...s.materialEdits }
    delete edits[key]
    const tex = { ...s.textureAssign }
    delete tex[key]
    return { materialEdits: edits, textureAssign: tex }
  }),
  assignTexture: (key, slot, assetName) => set((s) => {
    const cur = { ...s.textureAssign[key] }
    if (assetName) cur[slot] = assetName
    else delete cur[slot]
    return { textureAssign: { ...s.textureAssign, [key]: cur } }
  }),
  setTextureAssign: (textureAssign) => set({ textureAssign }),
  addAsset: (name, url) => {
    const taken = new Set(get().assets.map((a) => a.name))
    let unique = name
    for (let i = 2; taken.has(unique); i++) unique = name.replace(/(\.[^.]*)?$/, `-${i}$1`)
    set((s) => ({ assets: [...s.assets, { name: unique, url }] }))
    return unique
  },
  applyLook: (look) => set((s) => ({
    env: look.scene.env, exposure: look.scene.exposure, shadows: look.scene.shadows, grid: look.scene.grid,
    autoRotate: look.scene.autoRotate, background: look.scene.background, wireframe: look.wireframe,
    bloom: look.bloom.on, bloomStrength: look.bloom.strength, bloomRadius: look.bloom.radius, bloomThreshold: look.bloom.threshold,
    particles: { ...look.particles },
    materialEdits: { ...s.materialEdits, ...look.materials },
  })),
  set: (patch) => set(patch),
  resetView: () => set((s) => ({ resetNonce: s.resetNonce + 1 })),
  requestCapture: () => set((s) => ({ captureNonce: s.captureNonce + 1 })),
  zoom: (zoomDir) => set((s) => ({ zoomDir, zoomNonce: s.zoomNonce + 1 })),
}))
