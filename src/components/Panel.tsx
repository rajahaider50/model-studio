import { useState } from 'react'
import { Camera, Film, Info, Pause, Play, RotateCcw, SlidersHorizontal } from 'lucide-react'
import { BACKGROUNDS, ENV_PRESETS, useStore, type EnvPreset } from '../store'
import { formatBytes, formatNumber } from '../lib/files'

type Tab = 'animation' | 'scene' | 'info'

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="row">
      <span className="row-label">{label}</span>
      <div className="row-body">{children}</div>
    </div>
  )
}

function Toggle({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" className={`chip${on ? ' on' : ''}`} aria-pressed={on} onClick={onClick}>
      {children}
    </button>
  )
}

function AnimationTab() {
  const { clipNames, activeClip, playing, speed, source } = useStore()
  const { setActiveClip, setPlaying, set } = useStore()
  if (!source) return <p className="hint">Load a model to see its animations.</p>
  if (clipNames.length === 0) return <p className="hint">This model has no animations. You can still rotate and light it.</p>
  return (
    <>
      <Row label="Clip">
        <select value={activeClip ?? ''} onChange={(e) => setActiveClip(e.target.value)} aria-label="Animation clip">
          {clipNames.map((n, i) => <option key={`${n}-${i}`} value={n}>{n || `Clip ${i + 1}`}</option>)}
        </select>
        <button type="button" className="icon-btn" onClick={() => setPlaying(!playing)} aria-label={playing ? 'Pause' : 'Play'}>
          {playing ? <Pause size={18} /> : <Play size={18} />}
        </button>
      </Row>
      <Row label={`Speed ${speed.toFixed(2)}×`}>
        <input type="range" min="0.1" max="2" step="0.05" value={speed}
          onChange={(e) => set({ speed: Number(e.target.value) })} aria-label="Animation speed" />
      </Row>
    </>
  )
}

function SceneTab() {
  const { env, exposure, shadows, grid, autoRotate, background } = useStore()
  const { set } = useStore()
  return (
    <>
      <Row label="Lighting">
        <select value={env} onChange={(e) => set({ env: e.target.value as EnvPreset })} aria-label="Lighting preset">
          {ENV_PRESETS.map((p) => <option key={p} value={p}>{p[0].toUpperCase() + p.slice(1)}</option>)}
        </select>
      </Row>
      <Row label={`Exposure ${exposure.toFixed(2)}`}>
        <input type="range" min="0.2" max="2.5" step="0.05" value={exposure}
          onChange={(e) => set({ exposure: Number(e.target.value) })} aria-label="Exposure" />
      </Row>
      <Row label="Display">
        <Toggle on={shadows} onClick={() => set({ shadows: !shadows })}>Shadow</Toggle>
        <Toggle on={grid} onClick={() => set({ grid: !grid })}>Grid</Toggle>
        <Toggle on={autoRotate} onClick={() => set({ autoRotate: !autoRotate })}>Auto-rotate</Toggle>
      </Row>
      <Row label="Backdrop">
        {BACKGROUNDS.map((b) => (
          <button key={b.id} type="button" className={`swatch${background === b.value ? ' on' : ''}`}
            style={{ background: b.value }} aria-label={b.label} aria-pressed={background === b.value}
            onClick={() => set({ background: b.value })} />
        ))}
      </Row>
    </>
  )
}

function InfoTab() {
  const { stats, source } = useStore()
  if (!source) return <p className="hint">Load a model to see its details.</p>
  if (!stats) return <p className="hint">Reading model…</p>
  const items: [string, string][] = [
    ['File size', formatBytes(source.bytes)],
    ['Triangles', formatNumber(stats.triangles)],
    ['Vertices', formatNumber(stats.vertices)],
    ['Meshes', formatNumber(stats.meshes)],
    ['Materials', formatNumber(stats.materials)],
    ['Textures', formatNumber(stats.textures)],
    ['Bones', formatNumber(stats.bones)],
    ['Size (m)', `${stats.size.x.toFixed(2)} × ${stats.size.y.toFixed(2)} × ${stats.size.z.toFixed(2)}`],
  ]
  return (
    <dl className="stats">
      {items.map(([k, v]) => (<div key={k}><dt>{k}</dt><dd>{v}</dd></div>))}
    </dl>
  )
}

export default function Panel() {
  const [tab, setTab] = useState<Tab>('animation')
  const { resetView, requestCapture } = useStore()
  const hasModel = useStore((s) => !!s.source)
  const tabs: { id: Tab; label: string; icon: React.ReactNode }[] = [
    { id: 'animation', label: 'Animation', icon: <Film size={16} /> },
    { id: 'scene', label: 'Scene', icon: <SlidersHorizontal size={16} /> },
    { id: 'info', label: 'Details', icon: <Info size={16} /> },
  ]
  return (
    <section className="panel" aria-label="Controls">
      <div className="tabs" role="tablist">
        {tabs.map((t) => (
          <button key={t.id} role="tab" aria-selected={tab === t.id} className={`tab${tab === t.id ? ' on' : ''}`}
            onClick={() => setTab(t.id)} type="button">{t.icon}{t.label}</button>
        ))}
        <span className="spacer" />
        <button type="button" className="icon-btn" onClick={resetView} aria-label="Reset camera"><RotateCcw size={18} /></button>
        <button type="button" className="icon-btn" onClick={requestCapture} disabled={!hasModel} aria-label="Save screenshot"><Camera size={18} /></button>
      </div>
      <div className="tab-body">
        {tab === 'animation' && <AnimationTab />}
        {tab === 'scene' && <SceneTab />}
        {tab === 'info' && <InfoTab />}
      </div>
    </section>
  )
}
