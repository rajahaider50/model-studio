import { useCallback, useEffect, useRef, useState } from 'react'
import { Box, FolderOpen, Sparkles, X } from 'lucide-react'
import Scene from './components/Scene'
import Panel from './components/Panel'
import ViewerBar from './components/ViewerBar'
import { useStore } from './store'
import { prepareModel, BundleError } from './lib/bundle'
import { HEAVY_MODEL_BYTES } from './lib/perf'

const ACCEPT = '.glb,.gltf,.bin,.zip,.png,.jpg,.jpeg,.webp,model/gltf-binary,model/gltf+json,application/zip'

export default function App() {
  const input = useRef<HTMLInputElement>(null)
  const stage = useRef<HTMLElement>(null)
  const [dragging, setDragging] = useState(false)
  const { source, error, notice, loading, fullscreen } = useStore()
  const { setSource, setError, setNotice, setLoading } = useStore()

  const openFiles = useCallback(async (files: File[]) => {
    if (files.length === 0) return
    setLoading(true)
    try {
      const m = await prepareModel(files)
      setSource({ url: m.url, name: m.name, bytes: m.bytes, revoke: true, extraUrls: m.extraUrls, assets: m.assets })
      const perfHint = m.bytes >= HEAVY_MODEL_BYTES ? '. Large file detected — Smooth mode active.' : ''
      setNotice(`${m.notice}${perfHint}`)
    } catch (e) {
      setError(e instanceof BundleError ? e.message : `Could not open this file. ${e instanceof Error ? e.message : ''}`)
    }
  }, [setSource, setError, setNotice, setLoading])

  const openDemo = useCallback(async () => {
    try {
      const url = `${import.meta.env.BASE_URL}demo.glb`
      const res = await fetch(url)
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      const blob = await res.blob()
      setSource({ url: URL.createObjectURL(blob), name: 'demo.glb', bytes: blob.size, revoke: true })
    } catch (e) {
      setError(`Could not load the demo model. ${e instanceof Error ? e.message : ''}`)
    }
  }, [setSource, setError])

  // Release the blob URLs if the page closes.
  useEffect(() => () => { useStore.getState().setSource(null) }, [])

  // Status messages fade away by themselves.
  useEffect(() => {
    if (!notice) return
    const t = setTimeout(() => setNotice(null), 6000)
    return () => clearTimeout(t)
  }, [notice, setNotice])

  return (
    <div className="app"
      onDragOver={(e) => { e.preventDefault(); setDragging(true) }}
      onDragLeave={(e) => { if (e.currentTarget === e.target) setDragging(false) }}
      onDrop={(e) => { e.preventDefault(); setDragging(false); void openFiles(Array.from(e.dataTransfer.files)) }}>
      <header className="top">
        <div className="brand"><Box size={20} /><span>Model Studio</span></div>
        {source && <span className="filename" title={source.name}>{source.name}</span>}
        <button type="button" className="btn" onClick={() => input.current?.click()}>
          <FolderOpen size={16} /> Open
        </button>
        <input ref={input} type="file" accept={ACCEPT} multiple hidden
          onChange={(e) => { void openFiles(Array.from(e.target.files ?? [])); e.target.value = '' }} />
      </header>

      <main ref={stage} className={`stage${fullscreen === 'css' ? ' css-full' : ''}${fullscreen !== 'off' ? ' is-full' : ''}`}>
        <Scene />
        <ViewerBar target={stage} />
        {!source && (
          <div className="empty">
            <h1>Preview any 3D character or object</h1>
            <p>Open a .glb, a .gltf with its files, or a .zip. Textures inside a ZIP are found automatically.</p>
            <div className="empty-actions">
              <button type="button" className="btn" onClick={() => input.current?.click()}><FolderOpen size={16} /> Open file</button>
              <button type="button" className="btn ghost" onClick={() => void openDemo()}><Sparkles size={16} /> Try the demo</button>
            </div>
          </div>
        )}
        {loading && <div className="loading" role="status">Loading model…</div>}
        {error && (
          <div className="toast" role="alert">
            <span>{error}</span>
            <button type="button" className="icon-btn" onClick={() => setError(null)} aria-label="Dismiss"><X size={16} /></button>
          </div>
        )}
        {!error && notice && (
          <div className="toast info" role="status">
            <span>{notice}</span>
            <button type="button" className="icon-btn" onClick={() => setNotice(null)} aria-label="Dismiss"><X size={16} /></button>
          </div>
        )}
        {dragging && <div className="drop">Drop a .glb, .gltf or .zip to open it</div>}
      </main>

      <Panel />
    </div>
  )
}
