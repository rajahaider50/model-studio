import { ProviderRequestError, runGradioSpace } from './gradioClient'
import { HF_SPACE_PROVIDERS } from './hfSpaces'
import type {
  FallbackGenerationResult,
  ImageTo3DProvider,
  ImageTo3DRequest,
  ProviderAttemptError,
  ProviderId,
} from './types'

export const DEFAULT_PROVIDER_ORDER: ProviderId[] = ['hunyuan3d', 'trellis', 'triposr', 'instantmesh']

/** Returns the default free provider list filtered/ordered by enabled IDs. */
export function resolveProviders(
  enabledIds: ProviderId[],
  extraProviders: ImageTo3DProvider[] = [],
): ImageTo3DProvider[] {
  const byId = new Map<ProviderId, ImageTo3DProvider>()
  for (const p of HF_SPACE_PROVIDERS) byId.set(p.id, p)
  for (const p of extraProviders) byId.set(p.id, p)
  return enabledIds.map((id) => byId.get(id)).filter((p): p is ImageTo3DProvider => !!p)
}

/**
 * Tries each legitimate free provider sequentially in fallback order until one succeeds.
 * Stops immediately on user abort. Never rotates accounts or circumvents quotas.
 */
export async function generateWithFallback(
  req: ImageTo3DRequest,
  providers: ImageTo3DProvider[],
): Promise<FallbackGenerationResult> {
  if (providers.length === 0) {
    return {
      ok: false,
      attempts: [],
      error: 'Enable at least one Image-to-3D provider first.',
    }
  }

  const attempts: ProviderAttemptError[] = []
  const total = providers.length

  for (let i = 0; i < total; i++) {
    const provider = providers[i]
    if (req.signal?.aborted) {
      return { ok: false, attempts, error: 'Generation cancelled.' }
    }

    try {
      const result = await runGradioSpace(provider, req, i + 1, total)
      return { ok: true, result, attempts }
    } catch (err) {
      if (req.signal?.aborted) {
        return { ok: false, attempts, error: 'Generation cancelled.' }
      }
      const isTyped = err instanceof ProviderRequestError
      const reason = err instanceof Error ? err.message : String(err)
      attempts.push({
        providerId: provider.id,
        providerName: provider.name,
        spaceUrl: provider.spaceUrl,
        reason,
        isCorsOrNetwork: isTyped ? err.isCorsOrNetwork : false,
        isQuotaOrAuth: isTyped ? err.isQuotaOrAuth : false,
      })
      req.onProgress?.({
        providerId: provider.id,
        providerName: provider.name,
        status: 'failed',
        message: `${provider.name} failed — ${i + 1 < total ? 'trying next provider…' : 'no providers left.'}`,
        attempt: i + 1,
        totalAttempts: total,
      })
    }
  }

  const last = attempts[attempts.length - 1]
  return {
    ok: false,
    attempts,
    error: `All ${attempts.length} provider(s) failed. Last error (${last?.providerName ?? 'unknown'}): ${last?.reason ?? 'Unknown error'}`,
  }
}
