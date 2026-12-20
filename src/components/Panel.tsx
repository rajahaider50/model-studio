import { useRef, useState } from 'react'
import {
  Camera, Download, Eye, EyeOff, Film, FolderPlus, Info, Palette, Pause, Play,
  RotateCcw, Shirt, SlidersHorizontal, Sparkles, Trash2, Wand2,
} from 'lucide-react'
import { BACKGROUNDS, ENV_PRESETS, useStore, type EnvPreset, type ParticlePreset, type QualityMode } from '../store'
import { formatBytes, formatNumber } from '../lib/files'
import { PARTICLE_PRESETS, RANGES, SLOT_LABELS, TEXTURE_SLOTS } from '../lib/constants'
import { buildLook, parseLook, serializeLook } from '../lib/look'
import { downloadBlob } from '../lib/download'
import { BundleError, prepareModel } from '../lib/bundle'
import { HEAVY_MODEL_BYTES, HEAVY_TRIANGLES } from '../lib/perf'
import ExportTab from './ExportTab'
import GenerateTab from './GenerateTab'

type Tab = 'animation' | 'scene' | 'effects' | 'materials' | 'outfits' | 'export' | 'generate' | 'info'
const OUTFIT_ACCEPT = '.glb,.gltf,.bin,.zip,.png,.jpg,.jpeg,.webp,model/gltf-binary,model/gltf+json,application/zip'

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

function Range({ label, value, min, max, step, onChange, digits = 2 }: {
  label: string; value: number; min: number; max: number; step: number; onChange: (v: number) => void; digits?: number
}) {
  return (
    <Row label={`${label} ${value.toFixed(digits)}`}>
      <input type="range" min={min} max={max} step={step} value={value} aria-label={label}
        onChange={(e) => onChange(Number(e.target.value))} />
    </Row>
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
  const { env, exposure, shadows, grid, autoRotate, background, qualityMode, source, stats } = useStore()
  const { set, setQualityMode } = useStore()
  const autoSmooth = qualityMode === 'auto' && ((source?.bytes ?? 0) >= HEAVY_MODEL_BYTES || (stats?.triangles ?? 0) >= HEAVY_TRIANGLES)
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
      <Row label="Quality">
        <select value={qualityMode} onChange={(e) => setQualityMode(e.target.value as QualityMode)} aria-label="Render quality">
          <option value="auto">Auto (recommended)</option>
          <option value="smooth">Smooth (best FPS)</option>
          <option value="high">High quality</option>
        </select>
      </Row>
      {autoSmooth && (
        <p className="perf-note">Large model detected — Smooth mode active automatically to reduce lag.</p>
      )}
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

function EffectsTab() {
  const { bloom, bloomStrength, bloomRadius, bloomThreshold, wireframe, particles } = useStore()
  const { set, setError, setNotice, applyLook } = useStore()
  const lookInput = useRef<HTMLInputElement>(null)

  const saveLook = () => {
    const look = buildLook(useStore.getState())
    downloadBlob(new Blob([serializeLook(look)], { type: 'application/json' }), 'model-studio-look.json')
  }
  const loadLook = async (file: File) => {
    if (file.size > 1024 * 1024) { setError('This look file is too large.'); return }
    const res = parseLook(await file.text())
    if (!res.ok) { setError(res.reason); return }
    applyLook(res.look)
    setNotice('Look loaded. Material edits apply to materials with the same names.')
  }
  const choosePreset = (id: ParticlePreset) => {
    const color = PARTICLE_PRESETS.find((p) => p.id === id)?.color ?? particles.color
    set({ particles: { ...particles, preset: id, color } })
  }
  const setP = (patch: Partial<typeof particles>) => set({ particles: { ...particles, ...patch } })

  return (
    <>
      <Row label="Glow">
        <Toggle on={bloom} onClick={() => set({ bloom: !bloom })}>Bloom</Toggle>
        <Toggle on={wireframe} onClick={() => set({ wireframe: !wireframe })}>Wireframe</Toggle>
      </Row>
      {bloom && (
        <>
          <Range label="Strength" value={bloomStrength} min={RANGES.bloomStrength[0]} max={RANGES.bloomStrength[1]} step={0.05}
            onChange={(v) => set({ bloomStrength: v })} />
          <Range label="Radius" value={bloomRadius} min={RANGES.bloomRadius[0]} max={RANGES.bloomRadius[1]} step={0.05}
            onChange={(v) => set({ bloomRadius: v })} />
          <Range label="Threshold" value={bloomThreshold} min={RANGES.bloomThreshold[0]} max={RANGES.bloomThreshold[1]} step={0.05}
            onChange={(v) => set({ bloomThreshold: v })} />
          <p className="hint">Only bright areas glow. Raise a material's emissive intensity in Materials to make parts shine.</p>
        </>
      )}
      <Row label="Particles">
        <select value={particles.preset} onChange={(e) => choosePreset(e.target.value as ParticlePreset)} aria-label="Particle effect">
          {PARTICLE_PRESETS.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
        </select>
        {particles.preset !== 'off' && (
          <input type="color" className="color-input" value={particles.color} aria-label="Particle colour"
            onChange={(e) => setP({ color: e.target.value })} />
        )}
      </Row>
      {particles.preset !== 'off' && (
        <>
          <Range label="Amount" value={particles.count} min={RANGES.particleCount[0]} max={RANGES.particleCount[1]} step={50} digits={0}
            onChange={(v) => setP({ count: v })} />
          <Range label="Size" value={particles.size} min={RANGES.particleSize[0]} max={RANGES.particleSize[1]} step={0.01}
            onChange={(v) => setP({ size: v })} />
          <Range label="Speed" value={particles.speed} min={RANGES.particleSpeed[0]} max={RANGES.particleSpeed[1]} step={0.1}
            onChange={(v) => setP({ speed: v })} />
        </>
      )}
      <Row label="Look">
        <button type="button" className="chip" onClick={saveLook}>Save look</button>
        <button type="button" className="chip" onClick={() => lookInput.current?.click()}>Load look</button>
        <input ref={lookInput} type="file" accept=".json,application/json" hidden
          onChange={(e) => { const f = e.target.files?.[0]; if (f) void loadLook(f); e.target.value = '' }} />
      </Row>
      <p className="hint">A look stores lighting, glow, particles and colour edits. Images are not saved.</p>
    </>
  )
}

function MaterialsTab() {
  const { source, materials, materialEdits, textureAssign, assets } = useStore()
  const { editMaterial, resetMaterial, assignTexture, addAsset } = useStore()
  const [sel, setSel] = useState(0)
  const imageInput = useRef<HTMLInputElement>(null)

  if (!source) return <p className="hint">Load a model to edit its materials.</p>
  if (materials.length === 0) return <p className="hint">Reading materials…</p>
  const m = materials[Math.min(sel, materials.length - 1)]
  const e = materialEdits[m.key] ?? {}
  const assign = textureAssign[m.key] ?? {}

  return (
    <>
      <Row label="Material">
        <select value={m.key} onChange={(ev) => setSel(materials.findIndex((x) => x.key === ev.target.value))} aria-label="Material">
          {materials.map((x) => <option key={x.key} value={x.key}>{x.name}</option>)}
        </select>
      </Row>
      <Row label="Colour">
        <input type="color" className="color-input" value={e.color ?? m.color} aria-label="Base colour"
          onChange={(ev) => editMaterial(m.key, { color: ev.target.value })} />
      </Row>
      <Row label="Emissive">
        <input type="color" className="color-input" value={e.emissive ?? m.emissive} aria-label="Emissive colour"
          onChange={(ev) => editMaterial(m.key, { emissive: ev.target.value })} />
      </Row>
      <Range label="Glow power" value={e.emissiveIntensity ?? m.emissiveIntensity} min={RANGES.emissiveIntensity[0]}
        max={RANGES.emissiveIntensity[1]} step={0.1} onChange={(v) => editMaterial(m.key, { emissiveIntensity: v })} />
      {m.roughness !== null && (
        <Range label="Roughness" value={e.roughness ?? m.roughness} min={0} max={1} step={0.01}
          onChange={(v) => editMaterial(m.key, { roughness: v })} />
      )}
      {m.metalness !== null && (
        <Range label="Metalness" value={e.metalness ?? m.metalness} min={0} max={1} step={0.01}
          onChange={(v) => editMaterial(m.key, { metalness: v })} />
      )}
      <Range label="Opacity" value={e.opacity ?? m.opacity} min={RANGES.opacity[0]} max={RANGES.opacity[1]} step={0.01}
        onChange={(v) => editMaterial(m.key, { opacity: v })} />
      <p className="hint tight">Images</p>
      {TEXTURE_SLOTS.map((slot) => (
        <Row key={slot} label={SLOT_LABELS[slot]}>
          <select value={assign[slot] ?? ''} aria-label={`${SLOT_LABELS[slot]} image`}
            onChange={(ev) => assignTexture(m.key, slot, ev.target.value || null)}>
            <option value="">{m.slots.includes(slot) ? 'Model’s own' : 'None'}</option>
            {assets.map((a) => <option key={a.name} value={a.name}>{a.name}</option>)}
          </select>
        </Row>
      ))}
      <Row label="">
        <button type="button" className="chip" onClick={() => imageInput.current?.click()}>Add image</button>
        <button type="button" className="chip" onClick={() => resetMaterial(m.key)}>Reset material</button>
        <input ref={imageInput} type="file" accept="image/png,image/jpeg,image/webp,.png,.jpg,.jpeg,.webp" multiple hidden
          onChange={(ev) => {
            for (const f of Array.from(ev.target.files ?? [])) addAsset(f.name, URL.createObjectURL(f))
            ev.target.value = ''
          }} />
      </Row>
    </>
  )
}

function OutfitsTab() {
  const source = useStore((s) => s.source)
  const outfits = useStore((s) => s.outfits)
  const baseBones = useStore((s) => s.baseBones)
  const bodyParts = useStore((s) => s.bodyParts)
  const hiddenBodyParts = useStore((s) => s.hiddenBodyParts)
  const hiddenMeshes = useStore((s) => s.hiddenMeshes)
  const { addOutfit, toggleOutfit, removeOutfit, clearOutfits, toggleBodyPart, toggleMeshVisibility, resetBodyVisibility, setError, setNotice } = useStore()
  const input = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)

  const handleAdd = async (files: File[]) => {
    if (files.length === 0) return
    setBusy(true)
    try {
      const m = await prepareModel(files)
      const id = `outfit-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
      addOutfit({
        id,
        name: m.name,
        url: m.url,
        bytes: m.bytes,
        extraUrls: [...m.extraUrls, ...m.assets.map((a) => a.url)],
      })
      setNotice(`Added outfit "${m.name}". Binding to character skeleton…`)
    } catch (e) {
      setError(e instanceof BundleError ? e.message : `Could not open outfit file. ${e instanceof Error ? e.message : ''}`)
    } finally {
      setBusy(false)
    }
  }

  if (!source) return <p className="hint">Load a base character model first to add outfits or hide body parts.</p>

  const hiddenCount = hiddenBodyParts.length + hiddenMeshes.length
  const allMeshes = bodyParts.flatMap((g) => g.meshNames)

  return (
    <>
      <Row label="Outfits">
        <button type="button" className="chip on" disabled={busy} onClick={() => input.current?.click()}>
          <FolderPlus size={14} style={{ verticalAlign: '-2px', marginRight: 6 }} />
          {busy ? 'Opening…' : 'Add outfit'}
        </button>
        {outfits.length > 1 && (
          <button type="button" className="chip" onClick={clearOutfits}>Clear all</button>
        )}
        <input
          ref={input}
          type="file"
          accept={OUTFIT_ACCEPT}
          multiple
          hidden
          onChange={(ev) => { void handleAdd(Array.from(ev.target.files ?? [])); ev.target.value = '' }}
        />
      </Row>
      <p className="hint tight">
        {baseBones.length > 0
          ? `Base skeleton: ${formatNumber(baseBones.length)} bones`
          : 'Base model has no skeleton — outfits attach at model origin'}
      </p>

      {outfits.length === 0 ? (
        <p className="hint">Add a .glb, .gltf or .zip outfit exported with matching bone names. Outfit animations retarget automatically.</p>
      ) : (
        <div className="outfit-list" aria-label="Loaded outfits">
          {outfits.map((o) => {
            const m = o.boneMatch
            let meta = 'Binding…'
            let metaClass = 'outfit-meta'
            if (o.status === 'error') {
              meta = o.error || 'Failed to load outfit.'
              metaClass = 'outfit-meta err'
            } else if (o.status === 'ready' && m) {
              if (m.totalSkinned === 0) {
                meta = 'Static mesh (no skeleton) · attached to root'
              } else if (m.exactMatch) {
                meta = `Matched ${m.matchedBones}/${m.totalOutfitBones} bones`
                metaClass = 'outfit-meta ok'
              } else {
                meta = `Partial match ${m.matchedBones}/${m.totalOutfitBones} bones · ${m.missingBones.length} unmatched`
              }
              if (o.clipNames.length > 0) {
                meta += ` · ${o.clipNames.length} clip${o.clipNames.length === 1 ? '' : 's'} retargeted`
              }
            }
            return (
              <div key={o.id} className="outfit-item">
                <div className="outfit-info">
                  <div className="outfit-name" title={o.name}>{o.name} ({formatBytes(o.bytes)})</div>
                  <div className={metaClass}>{meta}</div>
                </div>
                <div className="outfit-actions">
                  <button
                    type="button"
                    className="icon-btn"
                    onClick={() => toggleOutfit(o.id)}
                    aria-label={o.visible ? `Hide ${o.name}` : `Show ${o.name}`}
                    aria-pressed={o.visible}
                  >
                    {o.visible ? <Eye size={17} /> : <EyeOff size={17} />}
                  </button>
                  <button
                    type="button"
                    className="icon-btn"
                    onClick={() => removeOutfit(o.id)}
                    aria-label={`Remove ${o.name}`}
                  >
                    <Trash2 size={17} />
                  </button>
                </div>
              </div>
            )
          })}
        </div>
      )}

      <p className="hint tight">Body parts (hide to stop clipping)</p>
      {bodyParts.length === 0 ? (
        <p className="hint">Reading character parts…</p>
      ) : (
        <>
          <div className="part-chips">
            {bodyParts.map((group) => {
              const hidden = hiddenBodyParts.includes(group.id)
              return (
                <button
                  key={group.id}
                  type="button"
                  className={`chip${hidden ? ' hidden-part' : ' on'}`}
                  aria-pressed={!hidden}
                  onClick={() => toggleBodyPart(group.id)}
                >
                  {group.label} ({group.meshCount})
                </button>
              )
            })}
            {hiddenCount > 0 && (
              <button type="button" className="chip" onClick={resetBodyVisibility}>Show all</button>
            )}
          </div>
          {allMeshes.length > 1 && (
            <details className="mesh-details">
              <summary>Individual meshes ({allMeshes.length})</summary>
              <div className="mesh-grid">
                {allMeshes.map((name) => {
                  const hidden = hiddenMeshes.includes(name)
                  return (
                    <button
                      key={name}
                      type="button"
                      className={`chip small${hidden ? ' hidden-part' : ''}`}
                      aria-pressed={!hidden}
                      onClick={() => toggleMeshVisibility(name)}
                    >
                      {name}
                    </button>
                  )
                })}
              </div>
            </details>
          )}
        </>
      )}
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
    { id: 'effects', label: 'Effects', icon: <Sparkles size={16} /> },
    { id: 'materials', label: 'Materials', icon: <Palette size={16} /> },
    { id: 'outfits', label: 'Outfits', icon: <Shirt size={16} /> },
    { id: 'export', label: 'Export', icon: <Download size={16} /> },
    { id: 'generate', label: '3D Gen', icon: <Wand2 size={16} /> },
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
        {tab === 'effects' && <EffectsTab />}
        {tab === 'materials' && <MaterialsTab />}
        {tab === 'outfits' && <OutfitsTab />}
        {tab === 'export' && <ExportTab />}
        {tab === 'generate' && <GenerateTab />}
        {tab === 'info' && <InfoTab />}
      </div>
    </section>
  )
}
