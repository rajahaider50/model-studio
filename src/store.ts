import { create } from 'zustand'
import type { ModelStats } from './lib/modelStats'

export type EnvPreset = 'studio' | 'city' | 'sunset' | 'dawn' | 'warehouse' | 'forest'
export const ENV_PRESETS: EnvPreset[] = ['studio', 'city', 'sunset', 'dawn', 'warehouse', 'forest']

export const BACKGROUNDS = [
  { id: 'graphite', label: 'Graphite', value: '#141824' },
  { id: 'black', label: 'Black', value: '#000000' },
  { id: 'grey', label: 'Grey', value: '#8a93a6' },
  { id: 'white', label: 'White', value: '#f2f4f8' },
] as const

export interface ModelSource {
  url: string
  name: string
  bytes: number
  revoke: boolean // true when url is a blob: URL we must release
}

interface State {
  source: ModelSource | null
  error: string | null
  loading: boolean
  stats: ModelStats | null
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
  // signals
  resetNonce: number
  captureNonce: number

  setSource: (s: ModelSource | null) => void
  setError: (e: string | null) => void
  setLoading: (v: boolean) => void
  setStats: (s: ModelStats | null) => void
  setClips: (names: string[]) => void
  setActiveClip: (n: string) => void
  setPlaying: (v: boolean) => void
  set: (patch: Partial<State>) => void
  resetView: () => void
  requestCapture: () => void
}

export const useStore = create<State>((set, get) => ({
  source: null, error: null, loading: false, stats: null,
  clipNames: [], activeClip: null, playing: true, speed: 1,
  env: 'studio', exposure: 1, shadows: true, grid: true, autoRotate: false,
  background: BACKGROUNDS[0].value,
  resetNonce: 0, captureNonce: 0,

  setSource: (s) => {
    const prev = get().source
    if (prev?.revoke) URL.revokeObjectURL(prev.url)
    set({ source: s, error: null, stats: null, clipNames: [], activeClip: null, playing: true, loading: !!s })
  },
  setError: (error) => set({ error, loading: false }),
  setLoading: (loading) => set({ loading }),
  setStats: (stats) => set({ stats, loading: false }),
  setClips: (names) => set({ clipNames: names, activeClip: names[0] ?? null, playing: true }),
  setActiveClip: (activeClip) => set({ activeClip, playing: true }),
  setPlaying: (playing) => set({ playing }),
  set: (patch) => set(patch),
  resetView: () => set((s) => ({ resetNonce: s.resetNonce + 1 })),
  requestCapture: () => set((s) => ({ captureNonce: s.captureNonce + 1 })),
}))
