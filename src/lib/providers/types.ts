export type ProviderId = 'hunyuan3d' | 'trellis' | 'triposr' | 'instantmesh' | 'custom'

export type ProviderStatus =
  | 'idle'
  | 'uploading'
  | 'queued'
  | 'generating'
  | 'downloading'
  | 'succeeded'
  | 'failed'

export interface GenerationProgress {
  providerId: ProviderId
  providerName: string
  status: ProviderStatus
  message: string
  attempt: number
  totalAttempts: number
}

export interface ImageTo3DRequest {
  image: Blob
  filename: string
  seed?: number
  steps?: number
  removeBackground?: boolean
  /** Optional Hugging Face token held strictly in memory (never persisted to localStorage). */
  hfToken?: string
  /** Optional HTTPS CORS proxy base URL (e.g. a user-deployed free Cloudflare Worker). */
  proxyUrl?: string
  signal?: AbortSignal
  onProgress?: (progress: GenerationProgress) => void
  /** Injectable fetch for unit testing. */
  fetchFn?: typeof fetch
}

export interface ImageTo3DResult {
  blob: Blob
  filename: string
  providerId: ProviderId
  providerName: string
  format: 'glb' | 'obj'
  elapsedMs: number
  rawUrl?: string
}

export interface ProviderAttemptError {
  providerId: ProviderId
  providerName: string
  spaceUrl: string
  reason: string
  isCorsOrNetwork: boolean
  isQuotaOrAuth: boolean
}

export type FallbackGenerationResult =
  | { ok: true; result: ImageTo3DResult; attempts: ProviderAttemptError[] }
  | { ok: false; attempts: ProviderAttemptError[]; error: string }

export interface ImageTo3DProvider {
  id: ProviderId
  name: string
  spaceId: string
  spaceUrl: string
  apiBaseUrl: string
  description: string
  outputFormat: 'glb' | 'obj'
  preferredEndpoints: string[]
  supportsToken: boolean
  generate(req: ImageTo3DRequest): Promise<ImageTo3DResult>
}
