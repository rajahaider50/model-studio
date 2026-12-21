import { describe, expect, it } from 'vitest'
import {
  DEFAULT_KAGGLE_SETTINGS,
  KAGGLE_HY3D_URLS,
  buildKaggleSettingsSnippet,
  clampKaggleSettings,
} from '../lib/kaggle'
import { safeExternalHref } from '../lib/providers/urlSafety'

describe('kaggle Hunyuan3D 2.1 helper', () => {
  it('exposes valid HTTPS launch URLs preserving Kaggle ?src= query parameters', () => {
    const main = safeExternalHref(KAGGLE_HY3D_URLS.mainNotebook)
    const weights = safeExternalHref(KAGGLE_HY3D_URLS.weightsNotebook)
    const repo = safeExternalHref(KAGGLE_HY3D_URLS.repo)
    expect(main).toContain('https://kaggle.com/kernels/welcome?src=')
    expect(weights).toContain('hunyuan3d_2_1_weights_builder.ipynb')
    expect(repo).toBe('https://github.com/Gaurav-Kumar98/hunyuan3d-2.1-kaggle')
  })

  it('clamps out-of-range settings safely for dual 16 GB T4 GPUs', () => {
    const clamped = clampKaggleSettings({
      steps: 999,
      octree_resolution: 999 as 256,
      max_faces: 999999,
      texture_views: 20,
      texture_resolution: 1024 as 512,
      seed: -5,
    })
    expect(clamped.steps).toBe(60)
    expect(clamped.octree_resolution).toBe(256)
    expect(clamped.max_faces).toBe(200000)
    expect(clamped.texture_views).toBe(9)
    expect(clamped.texture_resolution).toBe(512)
    expect(clamped.seed).toBe(0)
  })

  it('generates a valid Python SETTINGS block matching notebook keys', () => {
    const code = buildKaggleSettingsSnippet({ ...DEFAULT_KAGGLE_SETTINGS, max_faces: 120000, force_rembg: true })
    expect(code).toContain('SETTINGS = dict(')
    expect(code).toContain('max_faces=120000,')
    expect(code).toContain('force_rembg=True,')
    expect(code).toContain('texture_resolution=512,')
    expect(code).toContain('skip_existing=True,')
  })
})
