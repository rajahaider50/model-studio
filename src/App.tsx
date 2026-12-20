import { useCallback, useEffect, useRef, useState } from 'react'
import { Box, FolderOpen, Sparkles, X } from 'lucide-react'
import Scene from './components/Scene'
import Panel from './components/Panel'
import { useStore } from './store'
import { checkModelFile } from './lib/files'

export default function App() {
  const input = useRef<HTMLInputElement>(null)
  const [dragging, setDragging] = useState(false)
  const { source, error, loading } = useStore()
  const { setSource, setError } = useStore()

  const openFile = useCallback(async (file: File) => {
    const check = await checkModelFile(file)
    if (!check.ok) { setError(check.reason); return }
    setSource({ url: URL.createObjectURL(file), name: file.name, bytes: file.size, revoke: true })
  }, [setSource, setError])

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

  // Release the blob URL if the page closes.
  useEffect(() => () => { useStore.getState().setSource(null) }, [])

  return (
    <div className="app"
      onDragOver={(e) => { e.preventDefault(); setDragging(true) }}
      onDragLeave={(e) => { if (e.currentTarget === e.target) setDragging(false) }}
      onDrop={(e) => { e.preventDefault(); setDragging(false); const f = e.dataTransfer.files[0]; if (f) void openFile(f) }}>
      <header className="top">
        <div className="brand"><Box size={20} /><span>Model Studio</span></div>
        {source && <span className="filename" title={source.name}>{source.name}</span>}
        <button type="button" className="btn" onClick={() => input.current?.click()}>
          <FolderOpen size={16} /> Open GLB
        </button>
        <input ref={input} type="file" accept=".glb,model/gltf-binary" hidden
          onChange={(e) => { const f = e.target.files?.[0]; if (f) void openFile(f); e.target.value = '' }} />
      </header>

      <main className="stage">
        <Scene />
        {!source && (
          <div className="empty">
            <h1>Preview any 3D character or object</h1>
            <p>Open a .glb file to rotate it, play its animations and test the lighting.</p>
            <div className="empty-actions">
              <button type="button" className="btn" onClick={() => input.current?.click()}><FolderOpen size={16} /> Open GLB</button>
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
        {dragging && <div className="drop">Drop a .glb file to open it</div>}
      </main>

      <Panel />
    </div>
  )
}
