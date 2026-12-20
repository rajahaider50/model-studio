import { useEffect, useRef, useState } from 'react'
import { Download, ExternalLink, ImagePlus, Square, Wand2 } from 'lucide-react'
import { useStore } from '../store'
import { formatBytes } from '../lib/files'
import { downloadBlob } from '../lib/download'
import {
  DEFAULT_PROVIDER_ORDER,
  HF_SPACE_PROVIDERS,
  createCustomSpaceProvider,
  generateWithFallback,
  resolveProviders,
  safeExternalHref,
  validateHttpsUrl,
  type GenerationProgress,
  type ImageTo3DResult,
  type ProviderAttemptError,
  type ProviderId,
} from '../lib/providers'

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="row">
      <span className="row-label">{label}</span>
      <div className="row-body">{children}</div>
    </div>
  )
}

export default function GenerateTab() {
  const setSource = useStore((s) => s.setSource)
  const setNotice = useStore((s) => s.setNotice)
  const setError = useStore((s) => s.setError)

  const fileInput = useRef<HTMLInputElement>(null)
  const abortRef = useRef<AbortController | null>(null)

  const [imageFile, setImageFile] = useState<File | null>(null)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [enabled, setEnabled] = useState<ProviderId[]>(DEFAULT_PROVIDER_ORDER)
  const [removeBg, setRemoveBg] = useState(true)
  const [steps, setSteps] = useState(25)
  const [seed, setSeed] = useState(0)

  // Held strictly in memory — never written to localStorage/sessionStorage.
  const [hfToken, setHfToken] = useState('')
  const [proxyUrl, setProxyUrl] = useState('')
  const [customSpaceUrl, setCustomSpaceUrl] = useState('')

  const [running, setRunning] = useState(false)
  const [progress, setProgress] = useState<GenerationProgress | null>(null)
  const [attempts, setAttempts] = useState<ProviderAttemptError[]>([])
  const [lastResult, setLastResult] = useState<ImageTo3DResult | null>(null)

  useEffect(() => () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl)
  }, [previewUrl])

  useEffect(() => () => {
    abortRef.current?.abort()
  }, [])

  const pickImage = (file: File | undefined) => {
    if (!file) return
    if (!/\.(png|jpe?g|webp)$/i.test(file.name) && !file.type.startsWith('image/')) {
      setError('Pick a PNG, JPG, or WebP reference image.')
      return
    }
    if (previewUrl) URL.revokeObjectURL(previewUrl)
    setImageFile(file)
    setPreviewUrl(URL.createObjectURL(file))
    setAttempts([])
    setLastResult(null)
  }

  const toggleProvider = (id: ProviderId) => {
    setEnabled((cur) => (cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id]))
  }

  const startGenerate = async () => {
    if (!imageFile) { setError('Pick a reference image first.'); return }

    if (proxyUrl.trim()) {
      const check = validateHttpsUrl(proxyUrl, 'Proxy URL')
      if (!check.ok) { setError(check.reason); return }
    }

    const extra = []
    let order = [...enabled]
    if (customSpaceUrl.trim()) {
      try {
        const custom = createCustomSpaceProvider(customSpaceUrl)
        extra.push(custom)
        order = ['custom', ...order.filter((x) => x !== 'custom')]
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Custom Space URL is invalid.')
        return
      }
    }

    const providers = resolveProviders(order, extra)
    if (providers.length === 0) {
      setError('Enable at least one free provider (or add a custom HTTPS Space URL).')
      return
    }

    abortRef.current?.abort()
    const controller = new AbortController()
    abortRef.current = controller

    setRunning(true)
    setAttempts([])
    setLastResult(null)
    setProgress(null)

    const outcome = await generateWithFallback(
      {
        image: imageFile,
        filename: imageFile.name,
        seed,
        steps,
        removeBackground: removeBg,
        hfToken: hfToken.trim() || undefined,
        proxyUrl: proxyUrl.trim() || undefined,
        signal: controller.signal,
        onProgress: setProgress,
      },
      providers,
    )

    setRunning(false)
    abortRef.current = null
    setAttempts(outcome.attempts)

    if (!outcome.ok) {
      if (!controller.signal.aborted) setError(outcome.error)
      return
    }

    const res = outcome.result
    setLastResult(res)
    if (res.format === 'glb') {
      const url = URL.createObjectURL(res.blob)
      setSource({ url, name: res.filename, bytes: res.blob.size, revoke: true })
      setNotice(`Generated ${res.filename} with ${res.providerName} (${(res.elapsedMs / 1000).toFixed(1)}s).`)
    } else {
      setNotice(`Generated ${res.filename} (${res.format.toUpperCase()}) with ${res.providerName}. Download it below.`)
    }
  }

  return (
    <>
      <Row label="Reference">
        <button type="button" className="chip on" disabled={running} onClick={() => fileInput.current?.click()}>
          <ImagePlus size={14} style={{ verticalAlign: '-2px', marginRight: 6 }} />
          {imageFile ? 'Change image' : 'Pick image'}
        </button>
        {imageFile && <span className="gen-file">{imageFile.name} ({formatBytes(imageFile.size)})</span>}
        <input
          ref={fileInput}
          type="file"
          accept="image/png,image/jpeg,image/webp,.png,.jpg,.jpeg,.webp"
          hidden
          onChange={(e) => { pickImage(e.target.files?.[0]); e.target.value = '' }}
        />
      </Row>

      {previewUrl && (
        <div className="gen-preview">
          <img src={previewUrl} alt="Reference preview" />
        </div>
      )}

      <p className="hint tight">Free providers (fallback order)</p>
      <div className="provider-list">
        {HF_SPACE_PROVIDERS.map((p, idx) => {
          const on = enabled.includes(p.id)
          const href = safeExternalHref(p.spaceUrl)
          return (
            <div key={p.id} className="provider-item">
              <button
                type="button"
                className={`chip small${on ? ' on' : ''}`}
                aria-pressed={on}
                onClick={() => toggleProvider(p.id)}
              >
                {idx + 1}. {p.name}
              </button>
              <span className="provider-desc">{p.description}</span>
              {href && (
                <a className="icon-btn" href={href} target="_blank" rel="noopener noreferrer" aria-label={`Open ${p.name} Space`}>
                  <ExternalLink size={15} />
                </a>
              )}
            </div>
          )
        })}
      </div>

      <Row label="Options">
        <button
          type="button"
          className={`chip${removeBg ? ' on' : ''}`}
          aria-pressed={removeBg}
          onClick={() => setRemoveBg((v) => !v)}
        >
          Remove background
        </button>
      </Row>

      <details className="mesh-details">
        <summary>Advanced (optional token, proxy, custom Space)</summary>
        <div className="gen-adv">
          <Row label={`Steps ${steps}`}>
            <input type="range" min="10" max="50" step="5" value={steps} aria-label="Generation steps"
              onChange={(e) => setSteps(Number(e.target.value))} />
          </Row>
          <Row label="Seed">
            <input type="number" className="text-input" value={seed} aria-label="Generation seed"
              onChange={(e) => setSeed(Number(e.target.value) || 0)} />
          </Row>
          <Row label="HF token">
            <input
              type="password"
              className="text-input"
              placeholder="hf_... (optional, memory only)"
              value={hfToken}
              autoComplete="off"
              aria-label="Hugging Face token"
              onChange={(e) => setHfToken(e.target.value)}
            />
          </Row>
          <Row label="CORS proxy">
            <input
              type="url"
              className="text-input"
              placeholder="https://your-worker.workers.dev"
              value={proxyUrl}
              aria-label="Optional CORS proxy URL"
              onChange={(e) => setProxyUrl(e.target.value)}
            />
          </Row>
          <Row label="Custom Space">
            <input
              type="url"
              className="text-input"
              placeholder="https://user-space.hf.space"
              value={customSpaceUrl}
              aria-label="Custom Hugging Face Space URL"
              onChange={(e) => setCustomSpaceUrl(e.target.value)}
            />
          </Row>
          <p className="hint">Your optional token stays only in memory and is never saved. Use only a proxy URL you own. Zero multi-account rotation.</p>
        </div>
      </details>

      <Row label="">
        {running ? (
          <button type="button" className="btn ghost small-btn" onClick={() => abortRef.current?.abort()}>
            <Square size={14} /> Cancel
          </button>
        ) : (
          <button type="button" className="btn small-btn" disabled={!imageFile} onClick={() => void startGenerate()}>
            <Wand2 size={15} /> Generate 3D
          </button>
        )}
        {lastResult && (
          <button type="button" className="chip on" onClick={() => downloadBlob(lastResult.blob, lastResult.filename)}>
            <Download size={14} style={{ verticalAlign: '-2px', marginRight: 5 }} />
            Download {lastResult.format.toUpperCase()}
          </button>
        )}
      </Row>

      {progress && (
        <p className="perf-note" role="status">
          [{progress.attempt}/{progress.totalAttempts}] {progress.message}
        </p>
      )}

      {attempts.length > 0 && (
        <div className="attempt-log" aria-label="Provider attempts">
          {attempts.map((a) => (
            <div key={`${a.providerId}-${a.reason.slice(0, 12)}`} className="outfit-meta err">
              {a.providerName}: {a.reason}
            </div>
          ))}
        </div>
      )}
    </>
  )
}
