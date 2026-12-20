import { useCallback, useEffect, useState } from 'react'
import { Cloud, FolderDown, LogIn, LogOut, RefreshCw, Sparkles, Trash2, Upload } from 'lucide-react'
import { DEFAULT_SERVICE_CONFIG, type CloudServiceConfig } from '../config/services'
import {
  checkBackendHealth,
  deleteCloudProject,
  downloadCloudProject,
  isBackendConfigured,
  isSupabaseConfigured,
  listCloudProjects,
  runBlenderCleanup,
  saveModelToCloud,
  supabaseSignIn,
  supabaseSignUp,
  type BackendHealth,
  type CloudProject,
  type CloudSession,
} from '../lib/cloud'
import { getExportHandlers } from '../lib/exportBridge'
import { buildLook, parseLook } from '../lib/look'
import { formatBytes } from '../lib/files'
import { t } from '../lib/i18n'
import { useStore } from '../store'

export default function CloudTab() {
  const lang = useStore((s) => s.lang)
  const source = useStore((s) => s.source)
  const { setSource, setError, setNotice, applyLook } = useStore()

  // Editable in-memory config initialized from src/config/services.ts (.env VITE_* vars)
  const [cfg, setCfg] = useState<CloudServiceConfig>(() => ({ ...DEFAULT_SERVICE_CONFIG }))
  const [health, setHealth] = useState<BackendHealth | null>(null)
  const [checking, setChecking] = useState(false)

  // Session token stays strictly in React memory (never persisted to storage)
  const [session, setSession] = useState<CloudSession | null>(null)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [authBusy, setAuthBusy] = useState(false)

  // Cloud projects
  const [projects, setProjects] = useState<CloudProject[]>([])
  const [projBusy, setProjBusy] = useState(false)
  const [saving, setSaving] = useState(false)

  // Blender headless cleanup options
  const [decimateRatio, setDecimateRatio] = useState(0.5)
  const [mergeVertices, setMergeVertices] = useState(true)
  const [groundModel, setGroundModel] = useState(true)
  const [recalcNormals, setRecalcNormals] = useState(true)
  const [cleaning, setCleaning] = useState(false)

  const supabaseReady = isSupabaseConfigured(cfg)
  const backendReady = isBackendConfigured(cfg)
  const blenderReady = Boolean(cfg.blenderSpaceUrl.trim())

  const updateCfg = <K extends keyof CloudServiceConfig>(key: K, val: CloudServiceConfig[K]) => {
    setCfg((prev) => ({ ...prev, [key]: val }))
    setHealth(null)
  }

  const refreshProjects = useCallback(async (activeSession: CloudSession | null = session) => {
    if (!activeSession || !backendReady) return
    setProjBusy(true)
    try {
      const list = await listCloudProjects(cfg, activeSession)
      setProjects(list)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not load cloud projects.')
    } finally {
      setProjBusy(false)
    }
  }, [cfg, backendReady, session, setError])

  useEffect(() => {
    if (session && backendReady) {
      void refreshProjects(session)
    }
  }, [session, backendReady, refreshProjects])

  const onCheckHealth = async () => {
    setChecking(true)
    try {
      const res = await checkBackendHealth(cfg)
      setHealth(res)
      setNotice(`${t(lang, 'cloudOnline')} (v${res.version})`)
    } catch (e) {
      setHealth(null)
      setError(e instanceof Error ? e.message : 'Backend health check failed.')
    } finally {
      setChecking(false)
    }
  }

  const onSignIn = async () => {
    setAuthBusy(true)
    try {
      const next = await supabaseSignIn(cfg, email, password)
      setSession(next)
      setPassword('')
      setNotice(`${t(lang, 'cloudSignedInAs')} ${next.email}`)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Sign-in failed.')
    } finally {
      setAuthBusy(false)
    }
  }

  const onSignUp = async () => {
    setAuthBusy(true)
    try {
      const res = await supabaseSignUp(cfg, email, password)
      setPassword('')
      if (res.session) {
        setSession(res.session)
        setNotice(`${t(lang, 'cloudSignedInAs')} ${res.session.email}`)
      } else if (res.needsEmailConfirm) {
        setNotice(t(lang, 'cloudConfirmEmail'))
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Sign-up failed.')
    } finally {
      setAuthBusy(false)
    }
  }

  const onSignOut = () => {
    setSession(null)
    setProjects([])
  }

  const onSaveCurrent = async () => {
    if (!session || !backendReady) { setError(t(lang, 'cloudNeedAuth')); return }
    if (!source) { setError(t(lang, 'cloudNeedModel')); return }
    const handlers = getExportHandlers()
    if (!handlers) { setError('Scene is still loading. Try again in a moment.'); return }

    setSaving(true)
    try {
      const exported = await handlers.exportGlb({ onlyVisible: true, includeAnimations: true })
      const lookJson = buildLook(useStore.getState()) as unknown as Record<string, unknown>
      const saved = await saveModelToCloud(cfg, session, {
        name: exported.filename,
        blob: exported.blob,
        lookJson,
      })
      setProjects((prev) => [saved, ...prev])
      setNotice(t(lang, 'cloudSavedNotice'))
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save model to cloud.')
    } finally {
      setSaving(false)
    }
  }

  const onLoadProject = async (proj: CloudProject) => {
    if (!session) return
    setProjBusy(true)
    try {
      const blob = await downloadCloudProject(cfg, session, proj.object_key)
      const safeName = proj.name.endsWith('.glb') ? proj.name : `${proj.name}.glb`
      setSource({
        url: URL.createObjectURL(blob),
        name: safeName,
        bytes: blob.size,
        revoke: true,
      })
      let lookRestored = false
      if (proj.look_json) {
        const parsed = parseLook(JSON.stringify(proj.look_json))
        if (parsed.ok) {
          applyLook(parsed.look)
          lookRestored = true
        }
      }
      setNotice(lookRestored ? t(lang, 'cloudLoadedWithLookNotice') : t(lang, 'cloudLoadedNotice'))
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not load cloud project.')
    } finally {
      setProjBusy(false)
    }
  }

  const onDeleteProject = async (proj: CloudProject) => {
    if (!session) return
    setProjBusy(true)
    try {
      await deleteCloudProject(cfg, session, proj.id)
      setProjects((prev) => prev.filter((p) => p.id !== proj.id))
      setNotice(t(lang, 'cloudDeletedNotice'))
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not delete project.')
    } finally {
      setProjBusy(false)
    }
  }

  const onRunBlenderCleanup = async () => {
    if (!blenderReady) { setError(t(lang, 'cloudNeedBlender')); return }
    if (!source) { setError(t(lang, 'cloudNeedModel')); return }
    const handlers = getExportHandlers()
    if (!handlers) { setError('Scene is still loading. Try again in a moment.'); return }

    setCleaning(true)
    try {
      const exported = await handlers.exportGlb({ onlyVisible: true, includeAnimations: true })
      const cleanedBlob = await runBlenderCleanup(
        cfg.blenderSpaceUrl,
        exported.blob,
        exported.filename,
        { decimateRatio, mergeVertices, groundModel, recalcNormals },
      )
      const outName = exported.filename.replace(/\.glb$/i, '') + '-cleaned.glb'
      setSource({
        url: URL.createObjectURL(cleanedBlob),
        name: outName,
        bytes: cleanedBlob.size,
        revoke: true,
      })
      setNotice(t(lang, 'cloudCleanedNotice'))
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Blender cleanup failed.')
    } finally {
      setCleaning(false)
    }
  }

  return (
    <>
      <p className="hint tight">{t(lang, 'cloudTitle')}</p>
      <p className="hint cloud-note">{t(lang, 'cloudIntro')} {t(lang, 'cloudEditHint')}</p>

      <details className="mesh-details cloud-section" open={!backendReady && !supabaseReady}>
        <summary>{t(lang, 'cloudConnection')}</summary>
        <div className="cloud-fields">
          <div className="row">
            <label className="row-label" htmlFor="cloud-backend">{t(lang, 'cloudBackendUrl')}</label>
            <div className="row-body">
              <input
                id="cloud-backend"
                type="url"
                className="text-input"
                placeholder="https://api.up.railway.app"
                value={cfg.apiBaseUrl}
                onChange={(e) => updateCfg('apiBaseUrl', e.target.value)}
              />
            </div>
          </div>
          <div className="row">
            <label className="row-label" htmlFor="cloud-sb-url">{t(lang, 'cloudSupabaseUrl')}</label>
            <div className="row-body">
              <input
                id="cloud-sb-url"
                type="url"
                className="text-input"
                placeholder="https://xxxx.supabase.co"
                value={cfg.supabaseUrl}
                onChange={(e) => updateCfg('supabaseUrl', e.target.value)}
              />
            </div>
          </div>
          <div className="row">
            <label className="row-label" htmlFor="cloud-sb-key">{t(lang, 'cloudAnonKey')}</label>
            <div className="row-body">
              <input
                id="cloud-sb-key"
                type="password"
                className="text-input"
                placeholder="eyJ..."
                value={cfg.supabaseAnonKey}
                onChange={(e) => updateCfg('supabaseAnonKey', e.target.value)}
                autoComplete="off"
              />
            </div>
          </div>
          <div className="row">
            <label className="row-label" htmlFor="cloud-blender">{t(lang, 'cloudBlenderUrl')}</label>
            <div className="row-body">
              <input
                id="cloud-blender"
                type="url"
                className="text-input"
                placeholder="https://user-blender.hf.space"
                value={cfg.blenderSpaceUrl}
                onChange={(e) => updateCfg('blenderSpaceUrl', e.target.value)}
              />
            </div>
          </div>
          <div className="cloud-status-grid">
            <span className={`cloud-state${backendReady ? ' ok' : ''}`}>
              Railway: {backendReady ? (health ? t(lang, 'cloudOnline') : t(lang, 'cloudConfigured')) : t(lang, 'cloudLocal')}
            </span>
            <span className={`cloud-state${supabaseReady ? ' ok' : ''}`}>
              Supabase: {supabaseReady ? t(lang, 'cloudConfigured') : t(lang, 'cloudLocal')}
            </span>
            <span className={`cloud-state${health?.services.r2 ? ' ok' : ''}`}>
              R2: {health ? (health.services.r2 ? t(lang, 'cloudOnline') : t(lang, 'cloudLocal')) : t(lang, 'cloudLocal')}
            </span>
            <span className={`cloud-state${blenderReady ? ' ok' : ''}`}>
              Blender: {blenderReady ? t(lang, 'cloudConfigured') : t(lang, 'cloudLocal')}
            </span>
          </div>
          {backendReady && (
            <div className="row">
              <span className="row-label" />
              <div className="row-body">
                <button type="button" className="chip" disabled={checking} onClick={() => void onCheckHealth()}>
                  <RefreshCw size={14} className="inline-ico" />
                  {checking ? t(lang, 'cloudChecking') : t(lang, 'cloudCheckHealth')}
                </button>
              </div>
            </div>
          )}
        </div>
      </details>

      <p className="hint tight">{t(lang, 'cloudAccount')}</p>
      {session ? (
        <div className="outfit-item">
          <div className="outfit-info">
            <div className="outfit-name">{t(lang, 'cloudSignedInAs')}: {session.email}</div>
            <div className="outfit-meta ok">{t(lang, 'cloudTokenNote')}</div>
          </div>
          <button type="button" className="chip" onClick={onSignOut}>
            <LogOut size={14} className="inline-ico" /> {t(lang, 'cloudSignOut')}
          </button>
        </div>
      ) : (
        <div className="cloud-fields">
          <div className="row">
            <label className="row-label" htmlFor="cloud-email">{t(lang, 'cloudEmail')}</label>
            <div className="row-body">
              <input
                id="cloud-email"
                type="email"
                className="text-input"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="email"
                placeholder="you@example.com"
              />
            </div>
          </div>
          <div className="row">
            <label className="row-label" htmlFor="cloud-pass">{t(lang, 'cloudPassword')}</label>
            <div className="row-body">
              <input
                id="cloud-pass"
                type="password"
                className="text-input"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="current-password"
                placeholder="••••••••"
              />
            </div>
          </div>
          <div className="row">
            <span className="row-label" />
            <div className="row-body">
              <button type="button" className="btn small-btn" disabled={authBusy || !supabaseReady} onClick={() => void onSignIn()}>
                <LogIn size={14} /> {t(lang, 'cloudSignIn')}
              </button>
              <button type="button" className="btn ghost small-btn" disabled={authBusy || !supabaseReady} onClick={() => void onSignUp()}>
                {t(lang, 'cloudSignUp')}
              </button>
            </div>
          </div>
          <p className="hint cloud-note">{t(lang, 'cloudTokenNote')}</p>
        </div>
      )}

      <p className="hint tight">{t(lang, 'cloudProjects')}</p>
      {!session || !backendReady ? (
        <p className="hint cloud-note">{t(lang, 'cloudNeedAuth')}</p>
      ) : (
        <>
          <div className="row">
            <span className="row-label" />
            <div className="row-body">
              <button type="button" className="btn small-btn" disabled={saving || !source} onClick={() => void onSaveCurrent()}>
                <Upload size={14} /> {saving ? t(lang, 'cloudSaving') : t(lang, 'cloudSaveCurrent')}
              </button>
              <button type="button" className="chip" disabled={projBusy} onClick={() => void refreshProjects()}>
                <RefreshCw size={14} className="inline-ico" /> {t(lang, 'cloudRefresh')}
              </button>
            </div>
          </div>
          {projects.length === 0 ? (
            <p className="hint cloud-note">{t(lang, 'cloudNoProjects')}</p>
          ) : (
            <div className="outfit-list" aria-label={t(lang, 'cloudProjects')}>
              {projects.map((p) => (
                <div key={p.id} className="outfit-item">
                  <div className="outfit-info">
                    <div className="outfit-name" title={p.name}>
                      <Cloud size={13} className="inline-ico" /> {p.name}
                    </div>
                    <div className="outfit-meta">{formatBytes(p.file_size_bytes)}</div>
                  </div>
                  <div className="outfit-actions">
                    <button
                      type="button"
                      className="icon-btn"
                      disabled={projBusy}
                      aria-label={`${t(lang, 'cloudLoad')} ${p.name}`}
                      onClick={() => void onLoadProject(p)}
                    >
                      <FolderDown size={16} />
                    </button>
                    <button
                      type="button"
                      className="icon-btn"
                      disabled={projBusy}
                      aria-label={`${t(lang, 'cloudDelete')} ${p.name}`}
                      onClick={() => void onDeleteProject(p)}
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}

      <p className="hint tight">{t(lang, 'cloudBlenderTitle')}</p>
      <p className="hint cloud-note">{t(lang, 'cloudBlenderHint')}</p>
      <div className="row">
        <span className="row-label">{t(lang, 'cloudDecimate')} {Math.round(decimateRatio * 100)}%</span>
        <div className="row-body">
          <input
            type="range"
            min="0.1"
            max="1"
            step="0.05"
            value={decimateRatio}
            aria-label={t(lang, 'cloudDecimate')}
            onChange={(e) => setDecimateRatio(Number(e.target.value))}
          />
        </div>
      </div>
      <div className="row">
        <span className="row-label" />
        <div className="row-body">
          <button type="button" className={`chip${mergeVertices ? ' on' : ''}`} aria-pressed={mergeVertices} onClick={() => setMergeVertices(!mergeVertices)}>
            {t(lang, 'cloudMergeVerts')}
          </button>
          <button type="button" className={`chip${groundModel ? ' on' : ''}`} aria-pressed={groundModel} onClick={() => setGroundModel(!groundModel)}>
            {t(lang, 'cloudGroundModel')}
          </button>
          <button type="button" className={`chip${recalcNormals ? ' on' : ''}`} aria-pressed={recalcNormals} onClick={() => setRecalcNormals(!recalcNormals)}>
            {t(lang, 'cloudRecalcNormals')}
          </button>
        </div>
      </div>
      <div className="row">
        <span className="row-label" />
        <div className="row-body">
          <button type="button" className="btn small-btn" disabled={cleaning || !source || !blenderReady} onClick={() => void onRunBlenderCleanup()}>
            <Sparkles size={14} /> {cleaning ? t(lang, 'cloudCleaning') : t(lang, 'cloudRunCleanup')}
          </button>
        </div>
      </div>
    </>
  )
}
