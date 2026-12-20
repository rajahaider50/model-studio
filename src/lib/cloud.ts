import { validateHttpsUrl } from './providers/urlSafety'
import type { CloudServiceConfig } from '../config/services'

export interface CloudSession {
  accessToken: string
  userId: string
  email: string
}

export interface CloudProject {
  id: string
  name: string
  object_key: string
  file_size_bytes: number
  look_json?: Record<string, unknown> | null
  created_at?: string
}

export interface BackendHealth {
  status: string
  version: string
  services: { supabase: boolean; r2: boolean; blender: boolean }
}

export interface BlenderCleanupOptions {
  decimateRatio: number
  mergeVertices: boolean
  groundModel: boolean
  recalcNormals: boolean
}

function cleanBase(raw: string, label: string): string {
  const res = validateHttpsUrl(raw, label)
  if (!res.ok) throw new Error(res.reason)
  return res.url
}

/** Validates a presigned HTTPS URL while preserving its required query signature. */
function cleanSignedUrl(raw: string, label: string): string {
  let parsed: URL
  try {
    parsed = new URL(raw.trim())
  } catch {
    throw new Error(`${label} is not a valid URL.`)
  }
  if (parsed.protocol !== 'https:') throw new Error(`${label} must start with https://.`)
  if (parsed.username || parsed.password) throw new Error(`${label} must not contain embedded credentials.`)
  const originCheck = validateHttpsUrl(parsed.origin, label)
  if (!originCheck.ok) throw new Error(originCheck.reason)
  parsed.hash = ''
  return parsed.toString()
}

async function readErrorMessage(res: Response, fallback: string): Promise<string> {
  try {
    const data = await res.json() as { detail?: string; error_description?: string; msg?: string }
    return data.detail ?? data.error_description ?? data.msg ?? `${fallback} (HTTP ${res.status})`
  } catch {
    return `${fallback} (HTTP ${res.status})`
  }
}

export function isSupabaseConfigured(cfg: CloudServiceConfig): boolean {
  return Boolean(cfg.supabaseUrl.trim() && cfg.supabaseAnonKey.trim())
}

export function isBackendConfigured(cfg: CloudServiceConfig): boolean {
  return Boolean(cfg.apiBaseUrl.trim())
}

/** Checks health + enabled integrations on the Railway FastAPI backend. */
export async function checkBackendHealth(
  cfg: CloudServiceConfig,
  fetchFn: typeof fetch = fetch,
): Promise<BackendHealth> {
  const base = cleanBase(cfg.apiBaseUrl, 'Backend URL')
  const res = await fetchFn(`${base}/health`)
  if (!res.ok) throw new Error(await readErrorMessage(res, 'Backend health check failed'))
  return await res.json() as BackendHealth
}

/** Signs into Supabase Auth (GoTrue REST) and returns an in-memory session token. */
export async function supabaseSignIn(
  cfg: CloudServiceConfig,
  email: string,
  password: string,
  fetchFn: typeof fetch = fetch,
): Promise<CloudSession> {
  const base = cleanBase(cfg.supabaseUrl, 'Supabase URL')
  const key = cfg.supabaseAnonKey.trim()
  if (!key) throw new Error('Supabase anon key is required.')
  if (!email.trim() || !password) throw new Error('Enter both email and password.')

  const res = await fetchFn(`${base}/auth/v1/token?grant_type=password`, {
    method: 'POST',
    headers: { apikey: key, 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: email.trim(), password }),
  })
  if (!res.ok) throw new Error(await readErrorMessage(res, 'Sign-in failed'))
  const data = await res.json() as { access_token?: string; user?: { id?: string; email?: string } }
  if (!data.access_token || !data.user?.id) throw new Error('Supabase did not return a valid session.')
  return {
    accessToken: data.access_token,
    userId: data.user.id,
    email: data.user.email ?? email.trim(),
  }
}

/** Registers a new user with Supabase Auth. */
export async function supabaseSignUp(
  cfg: CloudServiceConfig,
  email: string,
  password: string,
  fetchFn: typeof fetch = fetch,
): Promise<{ session: CloudSession | null; needsEmailConfirm: boolean }> {
  const base = cleanBase(cfg.supabaseUrl, 'Supabase URL')
  const key = cfg.supabaseAnonKey.trim()
  if (!key) throw new Error('Supabase anon key is required.')
  if (!email.trim() || password.length < 6) throw new Error('Enter a valid email and a password of at least 6 characters.')

  const res = await fetchFn(`${base}/auth/v1/signup`, {
    method: 'POST',
    headers: { apikey: key, 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: email.trim(), password }),
  })
  if (!res.ok) throw new Error(await readErrorMessage(res, 'Sign-up failed'))
  const data = await res.json() as { access_token?: string; user?: { id?: string; email?: string } }
  if (data.access_token && data.user?.id) {
    return {
      session: { accessToken: data.access_token, userId: data.user.id, email: data.user.email ?? email.trim() },
      needsEmailConfirm: false,
    }
  }
  return { session: null, needsEmailConfirm: true }
}

/** Lists projects owned by the authenticated user. */
export async function listCloudProjects(
  cfg: CloudServiceConfig,
  session: CloudSession,
  fetchFn: typeof fetch = fetch,
): Promise<CloudProject[]> {
  const base = cleanBase(cfg.apiBaseUrl, 'Backend URL')
  const res = await fetchFn(`${base}/api/projects`, {
    headers: { Authorization: `Bearer ${session.accessToken}` },
  })
  if (!res.ok) throw new Error(await readErrorMessage(res, 'Could not load cloud projects'))
  return await res.json() as CloudProject[]
}

/** Requests a presigned R2 PUT URL, uploads the model blob directly to R2, and saves metadata in Supabase. */
export async function saveModelToCloud(
  cfg: CloudServiceConfig,
  session: CloudSession,
  model: { name: string; blob: Blob; lookJson?: Record<string, unknown> },
  fetchFn: typeof fetch = fetch,
): Promise<CloudProject> {
  const base = cleanBase(cfg.apiBaseUrl, 'Backend URL')
  const auth = { Authorization: `Bearer ${session.accessToken}`, 'Content-Type': 'application/json' }
  const contentType = model.blob.type || 'model/gltf-binary'

  const presignRes = await fetchFn(`${base}/api/uploads/presign`, {
    method: 'POST',
    headers: auth,
    body: JSON.stringify({
      filename: model.name,
      content_type: contentType,
      file_size_bytes: model.blob.size,
    }),
  })
  if (!presignRes.ok) throw new Error(await readErrorMessage(presignRes, 'Could not get R2 upload URL'))
  const presign = await presignRes.json() as { upload_url: string; object_key: string }
  const safeUploadUrl = cleanSignedUrl(presign.upload_url, 'R2 upload URL')

  const putRes = await fetchFn(safeUploadUrl, {
    method: 'PUT',
    headers: { 'Content-Type': contentType },
    body: model.blob,
  })
  if (!putRes.ok) throw new Error(`Cloudflare R2 upload failed (HTTP ${putRes.status}).`)

  const createRes = await fetchFn(`${base}/api/projects`, {
    method: 'POST',
    headers: auth,
    body: JSON.stringify({
      name: model.name.replace(/\.[^.]+$/, '').slice(0, 120) || 'Model',
      object_key: presign.object_key,
      file_size_bytes: model.blob.size,
      look_json: model.lookJson ?? null,
    }),
  })
  if (!createRes.ok) throw new Error(await readErrorMessage(createRes, 'Could not save project record'))
  return await createRes.json() as CloudProject
}

/** Downloads a saved project's GLB from Cloudflare R2 via a short-lived signed GET URL. */
export async function downloadCloudProject(
  cfg: CloudServiceConfig,
  session: CloudSession,
  objectKey: string,
  fetchFn: typeof fetch = fetch,
): Promise<Blob> {
  const base = cleanBase(cfg.apiBaseUrl, 'Backend URL')
  const res = await fetchFn(`${base}/api/files/download?object_key=${encodeURIComponent(objectKey)}`, {
    headers: { Authorization: `Bearer ${session.accessToken}` },
  })
  if (!res.ok) throw new Error(await readErrorMessage(res, 'Could not get R2 download URL'))
  const data = await res.json() as { download_url: string }
  const safeUrl = cleanSignedUrl(data.download_url, 'R2 download URL')

  const fileRes = await fetchFn(safeUrl)
  if (!fileRes.ok) throw new Error(`Could not download model from R2 (HTTP ${fileRes.status}).`)
  return await fileRes.blob()
}

/** Deletes a project record owned by the authenticated user. */
export async function deleteCloudProject(
  cfg: CloudServiceConfig,
  session: CloudSession,
  projectId: string,
  fetchFn: typeof fetch = fetch,
): Promise<void> {
  const base = cleanBase(cfg.apiBaseUrl, 'Backend URL')
  const res = await fetchFn(`${base}/api/projects/${encodeURIComponent(projectId)}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${session.accessToken}` },
  })
  if (!res.ok && res.status !== 204) throw new Error(await readErrorMessage(res, 'Could not delete project'))
}

/** Calls the Hugging Face Blender headless Docker Space directly (for quick cleanup without backend). */
export async function runBlenderCleanup(
  blenderSpaceUrl: string,
  blob: Blob,
  filename: string,
  opts: BlenderCleanupOptions,
  fetchFn: typeof fetch = fetch,
): Promise<Blob> {
  const base = cleanBase(blenderSpaceUrl, 'Blender Space URL')
  const form = new FormData()
  form.append('file', blob, filename)
  form.append('decimate_ratio', String(Math.max(0.05, Math.min(1, opts.decimateRatio))))
  form.append('merge_vertices', opts.mergeVertices ? 'true' : 'false')
  form.append('ground_model', opts.groundModel ? 'true' : 'false')
  form.append('recalc_normals', opts.recalcNormals ? 'true' : 'false')

  const res = await fetchFn(`${base}/process`, { method: 'POST', body: form })
  if (!res.ok) throw new Error(await readErrorMessage(res, 'Blender cleanup failed'))
  return await res.blob()
}
