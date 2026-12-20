import { describe, it, expect, vi } from 'vitest'
import type { CloudServiceConfig } from '../config/services'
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
} from '../lib/cloud'

const CFG: CloudServiceConfig = {
  apiBaseUrl: 'https://api.example.com',
  supabaseUrl: 'https://proj.supabase.co',
  supabaseAnonKey: 'anon-test-key',
  blenderSpaceUrl: 'https://user-blender.hf.space',
}

function jsonRes(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

describe('cloud client (Phase 6)', () => {
  it('detects configured vs local mode', () => {
    expect(isBackendConfigured(CFG)).toBe(true)
    expect(isSupabaseConfigured(CFG)).toBe(true)
    expect(isBackendConfigured({ ...CFG, apiBaseUrl: '  ' })).toBe(false)
    expect(isSupabaseConfigured({ ...CFG, supabaseAnonKey: '' })).toBe(false)
  })

  it('rejects non-HTTPS and private hosts', async () => {
    const fetchFn = vi.fn()
    await expect(checkBackendHealth({ ...CFG, apiBaseUrl: 'http://api.example.com' }, fetchFn)).rejects.toThrow()
    await expect(checkBackendHealth({ ...CFG, apiBaseUrl: 'https://127.0.0.1:8000' }, fetchFn)).rejects.toThrow()
    await expect(runBlenderCleanup('http://10.0.0.2:7860', new Blob(['x']), 'a.glb', {
      decimateRatio: 0.5, mergeVertices: true, groundModel: true, recalcNormals: true,
    }, fetchFn)).rejects.toThrow()
    expect(fetchFn).not.toHaveBeenCalled()
  })

  it('checks backend health', async () => {
    const fetchFn = vi.fn().mockResolvedValue(jsonRes({
      status: 'ok',
      version: '0.7.0',
      services: { supabase: true, r2: true, blender: false },
    }))
    const res = await checkBackendHealth(CFG, fetchFn)
    expect(fetchFn).toHaveBeenCalledWith('https://api.example.com/health')
    expect(res.services.r2).toBe(true)
  })

  it('signs in and signs up via Supabase GoTrue REST', async () => {
    const fetchFn = vi.fn()
      .mockResolvedValueOnce(jsonRes({ access_token: 'tok-123', user: { id: 'u-1', email: 'a@b.com' } }))
      .mockResolvedValueOnce(jsonRes({ user: { id: 'u-2', email: 'c@d.com' } }))

    const session = await supabaseSignIn(CFG, 'a@b.com', 'secret1', fetchFn)
    expect(session).toEqual({ accessToken: 'tok-123', userId: 'u-1', email: 'a@b.com' })

    const signup = await supabaseSignUp(CFG, 'c@d.com', 'secret2', fetchFn)
    expect(signup.session).toBeNull()
    expect(signup.needsEmailConfirm).toBe(true)
  })

  it('runs presign -> R2 PUT -> project POST sequence on save', async () => {
    const session = { accessToken: 'tok-1', userId: 'u-1', email: 'a@b.com' }
    const fetchFn = vi.fn()
      .mockResolvedValueOnce(jsonRes({
        upload_url: 'https://r2.example.com/put?sig=1',
        object_key: 'users/u-1/hero.glb',
      }))
      .mockResolvedValueOnce(new Response(null, { status: 200 }))
      .mockResolvedValueOnce(jsonRes({
        id: 'p-1',
        name: 'hero',
        object_key: 'users/u-1/hero.glb',
        file_size_bytes: 5,
      }))

    const proj = await saveModelToCloud(CFG, session, {
      name: 'hero.glb',
      blob: new Blob(['hello'], { type: 'model/gltf-binary' }),
      lookJson: { exposure: 1 },
    }, fetchFn)

    expect(proj.id).toBe('p-1')
    expect(fetchFn).toHaveBeenNthCalledWith(1, 'https://api.example.com/api/uploads/presign', expect.objectContaining({ method: 'POST' }))
    expect(fetchFn).toHaveBeenNthCalledWith(2, 'https://r2.example.com/put?sig=1', expect.objectContaining({ method: 'PUT' }))
    expect(fetchFn).toHaveBeenNthCalledWith(3, 'https://api.example.com/api/projects', expect.objectContaining({ method: 'POST' }))
  })

  it('lists, downloads, and deletes cloud projects', async () => {
    const session = { accessToken: 'tok-1', userId: 'u-1', email: 'a@b.com' }
    const fetchFn = vi.fn()
      .mockResolvedValueOnce(jsonRes([{ id: 'p-1', name: 'hero', object_key: 'users/u-1/hero.glb', file_size_bytes: 4 }]))
      .mockResolvedValueOnce(jsonRes({ download_url: 'https://r2.example.com/get?sig=2' }))
      .mockResolvedValueOnce(new Response('glb!', { status: 200 }))
      .mockResolvedValueOnce(new Response(null, { status: 204 }))

    const list = await listCloudProjects(CFG, session, fetchFn)
    expect(list).toHaveLength(1)

    const blob = await downloadCloudProject(CFG, session, 'users/u-1/hero.glb', fetchFn)
    expect(await blob.text()).toBe('glb!')

    await expect(deleteCloudProject(CFG, session, 'p-1', fetchFn)).resolves.toBeUndefined()
  })

  it('posts multipart form to Blender Docker Space cleanup endpoint', async () => {
    const fetchFn = vi.fn().mockResolvedValue(new Response('clean-glb', { status: 200 }))
    const out = await runBlenderCleanup(CFG.blenderSpaceUrl, new Blob(['raw']), 'hero.glb', {
      decimateRatio: 0.4,
      mergeVertices: true,
      groundModel: true,
      recalcNormals: false,
    }, fetchFn)
    expect(await out.text()).toBe('clean-glb')
    const [url, init] = fetchFn.mock.calls[0]
    expect(url).toBe('https://user-blender.hf.space/process')
    const form = init.body as FormData
    expect(form.get('decimate_ratio')).toBe('0.4')
    expect(form.get('merge_vertices')).toBe('true')
    expect(form.get('recalc_normals')).toBe('false')
  })
})
