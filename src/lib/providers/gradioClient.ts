import { hasGlbMagic } from '../files'
import { applyProxyUrl, validateHttpsUrl } from './urlSafety'
import type { ImageTo3DProvider, ImageTo3DRequest, ImageTo3DResult } from './types'

export interface SseEvent {
  event: string
  data: string
}

export interface GradioParam {
  label?: string
  parameter_name?: string
  parameter_has_default?: boolean
  parameter_default?: unknown
  type?: { type?: string } | string
  component?: string
}

export interface GradioEndpoint {
  apiName: string
  params: GradioParam[]
}

export class ProviderRequestError extends Error {
  readonly isCorsOrNetwork: boolean
  readonly isQuotaOrAuth: boolean

  constructor(message: string, opts?: { isCorsOrNetwork?: boolean; isQuotaOrAuth?: boolean }) {
    super(message)
    this.name = 'ProviderRequestError'
    this.isCorsOrNetwork = !!opts?.isCorsOrNetwork
    this.isQuotaOrAuth = !!opts?.isQuotaOrAuth
  }
}

/** Parses Server-Sent Events text returned by Gradio 4/5 `/gradio_api/call/.../<event_id>`. */
export function parseSseEvents(raw: string): SseEvent[] {
  const events: SseEvent[] = []
  const blocks = raw.replace(/\r\n/g, '\n').split('\n\n')
  for (const block of blocks) {
    if (!block.trim()) continue
    let event = 'message'
    const dataLines: string[] = []
    for (const line of block.split('\n')) {
      if (line.startsWith(':')) continue // comment / keep-alive
      if (line.startsWith('event:')) event = line.slice(6).trim()
      else if (line.startsWith('data:')) dataLines.push(line.slice(5).trimStart())
    }
    if (dataLines.length > 0 || event !== 'message') {
      events.push({ event, data: dataLines.join('\n') })
    }
  }
  return events
}

const MODEL_EXT_RE = /\.(glb|gltf|obj)(\?|#|$)/i

/** Recursively searches a Gradio output payload for a generated 3D model file reference. */
export function extractModelFileFromOutput(output: unknown): { path?: string; url?: string; format: 'glb' | 'obj' } | null {
  const visit = (node: unknown): { path?: string; url?: string; format: 'glb' | 'obj' } | null => {
    if (!node) return null
    if (typeof node === 'string') {
      const m = MODEL_EXT_RE.exec(node)
      if (m) {
        const format = m[1].toLowerCase() === 'obj' ? 'obj' : 'glb'
        return /^https?:\/\//i.test(node) ? { url: node, format } : { path: node, format }
      }
      return null
    }
    if (Array.isArray(node)) {
      // Prefer .glb over .obj if multiple outputs exist
      let objFallback: { path?: string; url?: string; format: 'glb' | 'obj' } | null = null
      for (const item of node) {
        const found = visit(item)
        if (found?.format === 'glb') return found
        if (found && !objFallback) objFallback = found
      }
      return objFallback
    }
    if (typeof node === 'object') {
      const rec = node as Record<string, unknown>
      // Gradio FileData shape: { path, url, orig_name, meta }
      const url = typeof rec.url === 'string' ? rec.url : undefined
      const path = typeof rec.path === 'string' ? rec.path : undefined
      const orig = typeof rec.orig_name === 'string' ? rec.orig_name : undefined
      const probe = orig ?? url ?? path ?? ''
      const m = MODEL_EXT_RE.exec(probe)
      if (m && (url || path)) {
        return { url, path, format: m[1].toLowerCase() === 'obj' ? 'obj' : 'glb' }
      }
      if (rec.value !== undefined) {
        const nested = visit(rec.value)
        if (nested) return nested
      }
      for (const val of Object.values(rec)) {
        const nested = visit(val)
        if (nested) return nested
      }
    }
    return null
  }
  return visit(output)
}

/** Picks the best matching named API endpoint from a Gradio `/gradio_api/info` JSON document. */
export function pickGradioEndpoint(info: unknown, preferred: string[]): GradioEndpoint | null {
  if (!info || typeof info !== 'object') return null
  const named = (info as { named_endpoints?: Record<string, { parameters?: GradioParam[] }> }).named_endpoints
  if (!named || typeof named !== 'object') return null

  for (const cand of preferred) {
    const withSlash = cand.startsWith('/') ? cand : `/${cand}`
    const hit = named[withSlash] ?? named[cand.replace(/^\//, '')]
    if (hit && Array.isArray(hit.parameters)) {
      return { apiName: withSlash.replace(/^\//, ''), params: hit.parameters }
    }
  }

  // Fallback: pick first endpoint that accepts an image parameter and looks like generation.
  for (const [key, ep] of Object.entries(named)) {
    if (!ep || !Array.isArray(ep.parameters)) continue
    const hasImage = ep.parameters.some((p) =>
      /image/i.test(`${p.component ?? ''} ${p.parameter_name ?? ''} ${p.label ?? ''}`),
    )
    if (hasImage && /gen|3d|mesh|shape|predict|run/i.test(key)) {
      return { apiName: key.replace(/^\//, ''), params: ep.parameters }
    }
  }
  return null
}

/** Maps a request + uploaded Gradio FileData onto the endpoint's declared parameter array. */
export function buildGradioArgs(
  params: GradioParam[],
  fileData: Record<string, unknown>,
  opts: { seed?: number; steps?: number; removeBackground?: boolean },
): unknown[] {
  const seed = Number.isFinite(opts.seed) ? Math.round(opts.seed!) : 0
  const steps = Number.isFinite(opts.steps) ? Math.max(5, Math.min(100, Math.round(opts.steps!))) : 25
  const rembg = opts.removeBackground ?? true
  let imagePlaced = false

  return params.map((p) => {
    const meta = `${p.parameter_name ?? ''} ${p.label ?? ''} ${p.component ?? ''}`.toLowerCase()
    const isImage = !imagePlaced && /\bimage\b|input_image|img/.test(meta) && !/multi|mv/.test(meta)
    if (isImage) {
      imagePlaced = true
      return fileData
    }
    if (/seed/.test(meta)) return seed
    if (/step/.test(meta)) return steps
    if (/rembg|remove.?bg|background/.test(meta)) return rembg
    if (/randomize/.test(meta)) return false
    if (p.parameter_has_default) return p.parameter_default
    if (typeof p.component === 'string' && /checkbox/i.test(p.component)) return false
    if (typeof p.component === 'string' && /textbox|text/i.test(p.component)) return ''
    if (typeof p.component === 'string' && /slider|number/i.test(p.component)) return 0
    return null
  })
}

/** Resolves a Gradio file output path/url into a validated HTTPS download URL. */
export function resolveGradioFileUrl(baseUrl: string, file: { path?: string; url?: string }): string {
  const cleanBase = baseUrl.replace(/\/+$/, '')
  if (file.url && /^https?:\/\//i.test(file.url)) {
    const check = validateHttpsUrl(file.url, 'Generated model URL')
    if (!check.ok) throw new ProviderRequestError(check.reason)
    return check.url
  }
  if (file.url && file.url.startsWith('/')) return `${cleanBase}${file.url}`
  if (file.path) return `${cleanBase}/gradio_api/file=${encodeURIComponent(file.path)}`
  throw new ProviderRequestError('The provider did not return a downloadable model file URL.')
}

function classifyHttpError(status: number, body: string): ProviderRequestError {
  const snippet = body.slice(0, 180).trim()
  if (status === 401 || status === 403) {
    return new ProviderRequestError(
      `Authorization required (HTTP ${status}). Add a free Hugging Face token in Advanced settings or open the Space directly.`,
      { isQuotaOrAuth: true },
    )
  }
  if (status === 429 || /quota|zerogpu|limit/i.test(snippet)) {
    return new ProviderRequestError(
      `Free GPU quota reached (HTTP ${status}). Try another provider or wait a few minutes.`,
      { isQuotaOrAuth: true },
    )
  }
  if (status === 503 || /sleep|building|loading/i.test(snippet)) {
    return new ProviderRequestError(`Space is waking up or unavailable (HTTP ${status}).`, { isCorsOrNetwork: false })
  }
  return new ProviderRequestError(`Space request failed (HTTP ${status})${snippet ? `: ${snippet}` : ''}`)
}

function wrapNetworkError(err: unknown): ProviderRequestError {
  if (err instanceof ProviderRequestError) return err
  if (err instanceof DOMException && err.name === 'AbortError') {
    return new ProviderRequestError('Generation cancelled by user.')
  }
  const msg = err instanceof Error ? err.message : String(err)
  const corsLikely = /failed to fetch|networkerror|cors|load failed/i.test(msg)
  return new ProviderRequestError(
    corsLikely
      ? 'Blocked by browser CORS or network error. Try the Space directly or configure a free Cloudflare Worker proxy.'
      : msg,
    { isCorsOrNetwork: corsLikely },
  )
}

function authHeaders(hfToken?: string): Record<string, string> {
  const token = hfToken?.trim()
  if (!token) return {}
  return { 'X-HF-Authorization': `Bearer ${token}` }
}

/**
 * Runs a full Gradio 4/5 image-to-3D job against a Hugging Face Space:
 * 1. Reads `/gradio_api/info` to adapt to the live endpoint schema.
 * 2. Uploads the reference image to `/gradio_api/upload`.
 * 3. Calls `POST /gradio_api/call/<apiName>` and reads SSE events from `GET .../<event_id>`.
 * 4. Downloads the generated GLB/OBJ blob and verifies GLB magic bytes when applicable.
 */
export async function runGradioSpace(
  provider: ImageTo3DProvider,
  req: ImageTo3DRequest,
  attempt: number,
  totalAttempts: number,
): Promise<ImageTo3DResult> {
  const baseCheck = validateHttpsUrl(provider.apiBaseUrl, `${provider.name} API URL`)
  if (!baseCheck.ok) throw new ProviderRequestError(baseCheck.reason)
  const baseUrl = baseCheck.url
  const fetchFn = req.fetchFn ?? fetch
  const headers = authHeaders(req.hfToken)
  const startMs = Date.now()

  const emit = (status: Parameters<NonNullable<ImageTo3DRequest['onProgress']>>[0]['status'], message: string) => {
    req.onProgress?.({
      providerId: provider.id,
      providerName: provider.name,
      status,
      message,
      attempt,
      totalAttempts,
    })
  }

  const requestUrl = (path: string) => applyProxyUrl(`${baseUrl}${path}`, req.proxyUrl)

  try {
    // Step 1: Discover endpoint schema (falls back cleanly if /info fails).
    emit('uploading', `Checking ${provider.name} schema…`)
    let endpoint: GradioEndpoint | null = null
    try {
      const infoRes = await fetchFn(requestUrl('/gradio_api/info'), { headers, signal: req.signal })
      if (infoRes.ok) {
        endpoint = pickGradioEndpoint(await infoRes.json(), provider.preferredEndpoints)
      }
    } catch (e) {
      if (req.signal?.aborted) throw e
      // Continue with preferred endpoint fallback below unless CORS completely blocks upload too.
    }
    const apiName = endpoint?.apiName ?? provider.preferredEndpoints[0]

    // Step 2: Upload the input image.
    emit('uploading', `Uploading image to ${provider.name}…`)
    const form = new FormData()
    form.append('files', req.image, req.filename || 'reference.png')
    const upRes = await fetchFn(requestUrl('/gradio_api/upload'), {
      method: 'POST',
      headers,
      body: form,
      signal: req.signal,
    })
    if (!upRes.ok) throw classifyHttpError(upRes.status, await upRes.text().catch(() => ''))
    const upJson = await upRes.json() as unknown
    const uploadedPath = Array.isArray(upJson) && typeof upJson[0] === 'string'
      ? upJson[0]
      : (upJson as { path?: string })?.path
    if (!uploadedPath) throw new ProviderRequestError(`${provider.name} upload did not return a file path.`)

    const fileData = {
      path: uploadedPath,
      orig_name: req.filename || 'reference.png',
      meta: { _type: 'gradio.FileData' },
    }
    const args = endpoint
      ? buildGradioArgs(endpoint.params, fileData, {
        seed: req.seed,
        steps: req.steps,
        removeBackground: req.removeBackground,
      })
      : [fileData]

    // Step 3: Trigger prediction via Gradio call API.
    emit('queued', `Starting ${provider.name} job…`)
    const callRes = await fetchFn(requestUrl(`/gradio_api/call/${encodeURIComponent(apiName)}`), {
      method: 'POST',
      headers: { ...headers, 'Content-Type': 'application/json' },
      body: JSON.stringify({ data: args }),
      signal: req.signal,
    })
    if (!callRes.ok) throw classifyHttpError(callRes.status, await callRes.text().catch(() => ''))
    const callJson = await callRes.json() as { event_id?: string }
    if (!callJson?.event_id) throw new ProviderRequestError(`${provider.name} did not return a job event ID.`)

    // Step 4: Read SSE result stream.
    emit('generating', `Generating 3D mesh on ${provider.name} (free GPU queue)…`)
    const sseRes = await fetchFn(
      requestUrl(`/gradio_api/call/${encodeURIComponent(apiName)}/${encodeURIComponent(callJson.event_id)}`),
      {
        headers: { ...headers, Accept: 'text/event-stream' },
        signal: req.signal,
      },
    )
    if (!sseRes.ok) throw classifyHttpError(sseRes.status, await sseRes.text().catch(() => ''))
    const sseText = await sseRes.text()
    const events = parseSseEvents(sseText)

    const errorEvt = events.find((e) => e.event === 'error')
    if (errorEvt) {
      const isQuota = /quota|zerogpu|limit/i.test(errorEvt.data)
      throw new ProviderRequestError(
        `${provider.name} error: ${errorEvt.data.slice(0, 180)}`,
        { isQuotaOrAuth: isQuota },
      )
    }

    const completeEvt = [...events].reverse().find((e) => e.event === 'complete')
    if (!completeEvt) {
      throw new ProviderRequestError(`${provider.name} ended without returning a completed 3D model.`)
    }

    let parsedOutput: unknown
    try {
      parsedOutput = JSON.parse(completeEvt.data)
    } catch {
      throw new ProviderRequestError(`${provider.name} returned malformed completion data.`)
    }

    const modelRef = extractModelFileFromOutput(parsedOutput)
    if (!modelRef) {
      throw new ProviderRequestError(`${provider.name} finished, but no GLB/OBJ model file was found in the output.`)
    }

    // Step 5: Download the generated model file.
    emit('downloading', `Downloading generated ${modelRef.format.toUpperCase()} from ${provider.name}…`)
    const fileUrl = resolveGradioFileUrl(baseUrl, modelRef)
    const modelRes = await fetchFn(applyProxyUrl(fileUrl, req.proxyUrl), { headers, signal: req.signal })
    if (!modelRes.ok) throw classifyHttpError(modelRes.status, await modelRes.text().catch(() => ''))
    const blob = await modelRes.blob()
    if (blob.size === 0) throw new ProviderRequestError(`${provider.name} returned an empty model file.`)

    if (modelRef.format === 'glb') {
      const head = await blob.slice(0, 12).arrayBuffer()
      if (!hasGlbMagic(head)) {
        throw new ProviderRequestError(`${provider.name} returned a file that is not a valid binary GLB.`)
      }
    }

    const stem = (req.filename || 'generated').replace(/\.[^.]+$/, '').replace(/[^a-zA-Z0-9_-]+/g, '-') || 'generated'
    const outName = `${stem}-${provider.id}.${modelRef.format}`
    emit('succeeded', `Generated ${outName} via ${provider.name}.`)

    return {
      blob: modelRef.format === 'glb' ? blob.slice(0, blob.size, 'model/gltf-binary') : blob,
      filename: outName,
      providerId: provider.id,
      providerName: provider.name,
      format: modelRef.format,
      elapsedMs: Date.now() - startMs,
      rawUrl: fileUrl,
    }
  } catch (err) {
    throw wrapNetworkError(err)
  }
}
