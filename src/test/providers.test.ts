import { describe, it, expect, vi } from 'vitest'
import {
  HF_SPACE_PROVIDERS,
  applyProxyUrl,
  buildGradioArgs,
  createCustomSpaceProvider,
  extractModelFileFromOutput,
  generateWithFallback,
  parseSseEvents,
  pickGradioEndpoint,
  resolveGradioFileUrl,
  runGradioSpace,
  safeExternalHref,
  validateHttpsUrl,
} from '../lib/providers'

const VALID_GLB = new Uint8Array([
  0x67, 0x6c, 0x54, 0x46, // "glTF"
  2, 0, 0, 0,
  12, 0, 0, 0,
])

describe('URL safety', () => {
  it('accepts clean HTTPS URLs and blocks unsafe/private hosts', () => {
    expect(validateHttpsUrl('https://tencent-hunyuan3d-2.hf.space/')).toEqual({
      ok: true,
      url: 'https://tencent-hunyuan3d-2.hf.space',
    })
    expect(validateHttpsUrl('http://example.com').ok).toBe(false)
    expect(validateHttpsUrl('javascript:alert(1)').ok).toBe(false)
    expect(validateHttpsUrl('https://user:pass@example.com').ok).toBe(false)
    expect(validateHttpsUrl('https://127.0.0.1/api').ok).toBe(false)
    expect(validateHttpsUrl('https://localhost:8080').ok).toBe(false)
    expect(validateHttpsUrl('https://169.254.169.254/latest/meta-data').ok).toBe(false)
    expect(validateHttpsUrl('https://192.168.1.10').ok).toBe(false)
    expect(safeExternalHref('javascript:void(0)')).toBeNull()
    expect(safeExternalHref('https://huggingface.co/spaces/tencent/Hunyuan3D-2')).toBe(
      'https://huggingface.co/spaces/tencent/Hunyuan3D-2',
    )
    expect(applyProxyUrl('https://example.hf.space/info', 'https://my-proxy.workers.dev/')).toBe(
      'https://my-proxy.workers.dev?url=https%3A%2F%2Fexample.hf.space%2Finfo',
    )
    expect(() => createCustomSpaceProvider('http://insecure.hf.space')).toThrow(/https/)
  })
})

describe('Gradio SSE and schema helpers', () => {
  it('parses SSE events including keep-alive comments', () => {
    const raw = [
      ': heartbeat',
      '',
      'event: generating',
      'data: {"progress": 0.5}',
      '',
      'event: complete',
      'data: [{"url":"https://example.hf.space/file=out.glb","orig_name":"out.glb"}]',
      '',
    ].join('\n')
    const events = parseSseEvents(raw)
    expect(events).toHaveLength(2)
    expect(events[0].event).toBe('generating')
    expect(events[1].event).toBe('complete')
  })

  it('prefers GLB over OBJ when extracting model files from Gradio outputs', () => {
    const found = extractModelFileFromOutput([
      { path: '/tmp/preview.obj', orig_name: 'preview.obj' },
      { url: 'https://x.hf.space/gradio_api/file=/tmp/mesh.glb', orig_name: 'mesh.glb' },
    ])
    expect(found).toEqual({
      url: 'https://x.hf.space/gradio_api/file=/tmp/mesh.glb',
      path: undefined,
      format: 'glb',
    })
    expect(extractModelFileFromOutput([{ text: 'no file' }])).toBeNull()
  })

  it('picks preferred endpoint and maps image/seed/steps/rembg arguments', () => {
    const info = {
      named_endpoints: {
        '/shape_generation': {
          parameters: [
            { parameter_name: 'caption', component: 'Textbox', parameter_has_default: true, parameter_default: '' },
            { parameter_name: 'image', component: 'Image' },
            { parameter_name: 'steps', component: 'Slider', parameter_has_default: true, parameter_default: 20 },
            { parameter_name: 'seed', component: 'Number', parameter_has_default: true, parameter_default: 0 },
            { parameter_name: 'check_box_rembg', component: 'Checkbox', parameter_has_default: true, parameter_default: true },
          ],
        },
      },
    }
    const ep = pickGradioEndpoint(info, ['generation_all', 'shape_generation'])
    expect(ep?.apiName).toBe('shape_generation')
    const args = buildGradioArgs(ep!.params, { path: '/tmp/in.png' }, { seed: 42, steps: 30, removeBackground: false })
    expect(args).toEqual(['', { path: '/tmp/in.png' }, 30, 42, false])
  })

  it('rejects private/http URLs in resolveGradioFileUrl', () => {
    expect(() => resolveGradioFileUrl('https://x.hf.space', { url: 'http://evil.com/a.glb' })).toThrow(/https/)
    expect(() => resolveGradioFileUrl('https://x.hf.space', { url: 'https://127.0.0.1/a.glb' })).toThrow(/private/)
    expect(resolveGradioFileUrl('https://x.hf.space', { path: '/tmp/a.glb' })).toBe(
      'https://x.hf.space/gradio_api/file=%2Ftmp%2Fa.glb',
    )
  })
})

describe('runGradioSpace & fallback chain', () => {
  it('completes the full upload -> call -> SSE -> GLB download pipeline', async () => {
    const fetchMock = vi.fn(async (url: string | URL | Request) => {
      const s = String(url)
      if (s.endsWith('/gradio_api/info')) {
        return new Response(JSON.stringify({
          named_endpoints: {
            '/generation_all': {
              parameters: [{ parameter_name: 'image', component: 'Image' }],
            },
          },
        }), { status: 200 })
      }
      if (s.endsWith('/gradio_api/upload')) {
        return new Response(JSON.stringify(['/tmp/ref.png']), { status: 200 })
      }
      if (s.endsWith('/gradio_api/call/generation_all')) {
        return new Response(JSON.stringify({ event_id: 'evt-1' }), { status: 200 })
      }
      if (s.endsWith('/gradio_api/call/generation_all/evt-1')) {
        const sse = 'event: complete\ndata: [{"url":"https://tencent-hunyuan3d-2.hf.space/gradio_api/file=/tmp/out.glb","orig_name":"out.glb"}]\n\n'
        return new Response(sse, { status: 200 })
      }
      if (s.includes('out.glb')) {
        return new Response(VALID_GLB, { status: 200, headers: { 'Content-Type': 'model/gltf-binary' } })
      }
      return new Response('Not found', { status: 404 })
    }) as unknown as typeof fetch

    const res = await runGradioSpace(
      HF_SPACE_PROVIDERS[0],
      {
        image: new Blob([new Uint8Array([1, 2, 3])], { type: 'image/png' }),
        filename: 'hero.png',
        hfToken: 'hf_test_token',
        fetchFn: fetchMock,
      },
      1,
      1,
    )
    expect(res.format).toBe('glb')
    expect(res.providerId).toBe('hunyuan3d')
    expect(res.filename).toBe('hero-hunyuan3d.glb')
    expect(res.blob.size).toBe(VALID_GLB.byteLength)
  })

  it('falls back to next provider on quota failure and records honest attempt log', async () => {
    const fetchMock = vi.fn(async (url: string | URL | Request) => {
      const s = String(url)
      // Provider 1 fails with HTTP 429 quota
      if (s.includes('hunyuan3d')) return new Response('ZeroGPU quota exceeded', { status: 429 })
      // Provider 2 succeeds
      if (s.endsWith('/gradio_api/info')) return new Response(JSON.stringify({ named_endpoints: {} }), { status: 200 })
      if (s.endsWith('/gradio_api/upload')) return new Response(JSON.stringify(['/tmp/ok.png']), { status: 200 })
      if (s.includes('/gradio_api/call/') && !s.includes('evt-2')) {
        return new Response(JSON.stringify({ event_id: 'evt-2' }), { status: 200 })
      }
      if (s.includes('evt-2')) {
        return new Response('event: complete\ndata: [{"path":"/tmp/model.glb","orig_name":"model.glb"}]\n\n', { status: 200 })
      }
      return new Response(VALID_GLB, { status: 200 })
    }) as unknown as typeof fetch

    const out = await generateWithFallback(
      {
        image: new Blob([new Uint8Array([1, 2, 3])], { type: 'image/png' }),
        filename: 'char.png',
        fetchFn: fetchMock,
      },
      HF_SPACE_PROVIDERS.slice(0, 2),
    )

    expect(out.ok).toBe(true)
    if (out.ok) {
      expect(out.result.providerId).toBe('trellis')
      expect(out.attempts).toHaveLength(1)
      expect(out.attempts[0].providerId).toBe('hunyuan3d')
      expect(out.attempts[0].isQuotaOrAuth).toBe(true)
    }
  })

  it('stops immediately without fallback when cancelled via AbortSignal', async () => {
    const ac = new AbortController()
    ac.abort()
    const fetchMock = vi.fn() as unknown as typeof fetch

    const out = await generateWithFallback(
      {
        image: new Blob([new Uint8Array([1])], { type: 'image/png' }),
        filename: 'a.png',
        signal: ac.signal,
        fetchFn: fetchMock,
      },
      HF_SPACE_PROVIDERS.slice(0, 3),
    )
    expect(out.ok).toBe(false)
    expect(fetchMock).not.toHaveBeenCalled()
  })
})
