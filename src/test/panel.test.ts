// @vitest-environment jsdom
import { describe, it, expect, beforeAll } from 'vitest'
import { createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { act } from 'react'
import Panel from '../components/Panel'
import { useStore } from '../store'

beforeAll(() => { (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true })

async function mount() {
  const el = document.createElement('div')
  document.body.appendChild(el)
  const root = createRoot(el)
  await act(async () => { root.render(createElement(Panel)) })
  return { el, root }
}

describe('Panel (client render)', () => {
  it('shows the empty state', async () => {
    useStore.getState().setSource(null)
    const { el, root } = await mount()
    expect(el.textContent).toContain('Load a model to see its animations')
    await act(async () => root.unmount())
  })

  it('lists clips and pauses/plays via the button', async () => {
    useStore.getState().setSource({ url: 'x', name: 'x.glb', bytes: 10, revoke: false })
    useStore.getState().setClips(['Run', 'Idle'])
    const { el, root } = await mount()
    const options = [...el.querySelectorAll('option')].map((o) => o.textContent)
    expect(options).toEqual(['Run', 'Idle'])
    const btn = el.querySelector('button[aria-label="Pause"]') as HTMLButtonElement
    await act(async () => btn.click())
    expect(useStore.getState().playing).toBe(false)
    expect(el.querySelector('button[aria-label="Play"]')).toBeTruthy()
    await act(async () => root.unmount())
  })

  it('scene tab toggles update the store', async () => {
    const { el, root } = await mount()
    const sceneTab = [...el.querySelectorAll('button[role="tab"]')].find((b) => b.textContent === 'Scene') as HTMLButtonElement
    await act(async () => sceneTab.click())
    const grid = [...el.querySelectorAll('button.chip')].find((b) => b.textContent === 'Grid') as HTMLButtonElement
    const before = useStore.getState().grid
    await act(async () => grid.click())
    expect(useStore.getState().grid).toBe(!before)
    await act(async () => root.unmount())
  })

  it('effects tab toggles bloom and lists particle presets', async () => {
    const { el, root } = await mount()
    const tab = [...el.querySelectorAll('button[role="tab"]')].find((b) => b.textContent === 'Effects') as HTMLButtonElement
    await act(async () => tab.click())
    const bloom = [...el.querySelectorAll('button.chip')].find((b) => b.textContent === 'Bloom') as HTMLButtonElement
    const before = useStore.getState().bloom
    await act(async () => bloom.click())
    expect(useStore.getState().bloom).toBe(!before)
    const options = [...el.querySelectorAll('option')].map((o) => o.textContent)
    expect(options).toEqual(['Off', 'Sparkles', 'Aura', 'Embers', 'Snow'])
    await act(async () => root.unmount())
  })

  it('materials tab lists the model materials', async () => {
    useStore.getState().setSource({ url: 'x', name: 'x.glb', bytes: 10, revoke: false })
    useStore.getState().setMaterials([{
      key: 'Skin', name: 'Skin', color: '#336699', emissive: '#000000', emissiveIntensity: 1,
      roughness: 0.5, metalness: 0, opacity: 1, transparent: false, slots: [],
    }])
    const { el, root } = await mount()
    const tab = [...el.querySelectorAll('button[role="tab"]')].find((b) => b.textContent === 'Materials') as HTMLButtonElement
    await act(async () => tab.click())
    const select = el.querySelector('select[aria-label="Material"]') as HTMLSelectElement
    expect([...select.options].map((o) => o.textContent)).toEqual(['Skin'])
    expect(el.querySelector('input[aria-label="Roughness"]')).toBeTruthy()
    await act(async () => root.unmount())
  })
})
