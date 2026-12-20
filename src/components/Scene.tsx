import { Suspense, useEffect, useMemo, useRef } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { ContactShadows, Environment, Grid, OrbitControls, useAnimations, useGLTF } from '@react-three/drei'
import * as THREE from 'three'
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js'
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js'
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib'
import { useStore } from '../store'
import { collectMaterials, computeFit, computeStats } from '../lib/modelStats'
import { SRGB_SLOTS, TEXTURE_SLOTS, type TextureSlot } from '../lib/constants'
import {
  applyMaterialEdit, applyWireframe, materialKeys, snapshotMaterial,
  type EditableMaterial, type MaterialBase,
} from '../lib/materialEdit'
import { autoAssign } from '../lib/textureMatch'
import { createParticleField, setTint, stepParticles } from '../lib/particles'
import { zoomDistance } from '../lib/view'
import { getCaptureRender, setCaptureRender } from '../lib/renderBridge'
import { ErrorBoundary } from './ErrorBoundary'

const HOME = new THREE.Vector3(3.2, 2.2, 4.2)
const MIN_DISTANCE = 0.3
const MAX_DISTANCE = 20

interface MatEntry {
  key: string
  mat: THREE.Material
  base: MaterialBase
  orig: Partial<Record<TextureSlot, THREE.Texture | null>>
}
type SlotRecord = Record<string, THREE.Texture | null>

function Model({ url, onReady }: { url: string; onReady: (b: { height: number; radius: number }) => void }) {
  const gltf = useGLTF(url)
  const group = useRef<THREE.Group>(null)
  const { actions, names, mixer } = useAnimations(gltf.animations, group)
  const gl = useThree((s) => s.gl)
  const { activeClip, playing, speed } = useStore()
  const materialEdits = useStore((s) => s.materialEdits)
  const textureAssign = useStore((s) => s.textureAssign)
  const assets = useStore((s) => s.assets)
  const wireframe = useStore((s) => s.wireframe)

  const fit = useMemo(() => computeFit(gltf.scene), [gltf.scene])
  const entries = useRef<MatEntry[]>([])
  const textures = useRef(new Map<string, Promise<THREE.Texture>>())
  const alive = useRef(true)
  const version = useRef(0)

  // Publish stats, clips and the material list once per loaded model; auto-match bundled images.
  useEffect(() => {
    const st = useStore.getState()
    st.setStats(computeStats(gltf.scene, gltf.animations))
    st.setClips(gltf.animations.map((a) => a.name))
    onReady({ height: fit.height, radius: fit.radius })

    const found = collectMaterials(gltf.scene)
    const keys = materialKeys(found.map((f) => f.name))
    const list: MatEntry[] = found.map((f, i) => {
      const rec = f.mat as unknown as Record<string, THREE.Texture | null | undefined>
      const orig: Partial<Record<TextureSlot, THREE.Texture | null>> = {}
      for (const slot of TEXTURE_SLOTS) orig[slot] = rec[slot] ?? null
      return { key: keys[i], mat: f.mat, base: snapshotMaterial(f.mat as unknown as EditableMaterial), orig }
    })
    entries.current = list
    st.setMaterials(list.map((e, i) => ({ ...e.base, key: e.key, name: found[i].name || `Material ${i + 1}` })))
    if (st.assets.length > 0) {
      st.setTextureAssign(autoAssign(
        list.map((e, i) => ({ key: e.key, name: found[i].name, has: e.base.slots })),
        st.assets.map((a) => a.name),
      ))
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gltf])

  // Apply colour/PBR edits, wireframe and swapped textures to the real materials.
  useEffect(() => {
    const v = ++version.current
    const urlByName = new Map(assets.map((a) => [a.name, a.url]))
    const getTexture = (url: string, srgb: boolean): Promise<THREE.Texture> => {
      const cacheKey = `${url}|${srgb ? 's' : 'l'}`
      let p = textures.current.get(cacheKey)
      if (!p) {
        p = new THREE.TextureLoader().loadAsync(url).then((tex) => {
          tex.flipY = false // glTF UVs expect un-flipped images
          tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace
          tex.wrapS = tex.wrapT = THREE.RepeatWrapping
          tex.anisotropy = Math.min(8, gl.capabilities.getMaxAnisotropy())
          return tex
        })
        textures.current.set(cacheKey, p)
      }
      return p
    }

    for (const e of entries.current) {
      const rec = e.mat as unknown as SlotRecord
      const assign = textureAssign[e.key] ?? {}
      const assigned: TextureSlot[] = []
      for (const slot of TEXTURE_SLOTS) {
        if (!(slot in rec)) continue
        const name = assign[slot]
        const url = name ? urlByName.get(name) : undefined
        if (!url) {
          const orig = e.orig[slot] ?? null
          if (rec[slot] !== orig) { rec[slot] = orig; e.mat.needsUpdate = true }
          continue
        }
        assigned.push(slot)
        getTexture(url, SRGB_SLOTS.includes(slot)).then((tex) => {
          if (!alive.current || v !== version.current) return
          if (rec[slot] !== tex) { rec[slot] = tex; e.mat.needsUpdate = true }
        }).catch(() => {
          if (alive.current && v === version.current) useStore.getState().setError(`Could not load the image "${name}".`)
        })
      }
      const editable = e.mat as unknown as EditableMaterial
      applyMaterialEdit(editable, e.base, materialEdits[e.key], assigned)
      applyWireframe(editable, wireframe)
    }
  }, [gltf, materialEdits, textureAssign, assets, wireframe, gl])

  useEffect(() => {
    alive.current = true
    const cache = textures.current
    return () => {
      alive.current = false
      cache.forEach((p) => { void p.then((t) => t.dispose()).catch(() => {}) })
      cache.clear()
    }
  }, [])

  // Switch active clip (crossfade).
  useEffect(() => {
    if (!activeClip) return
    const next = actions[activeClip]
    if (!next) return
    Object.entries(actions).forEach(([n, a]) => { if (n !== activeClip) a?.fadeOut(0.25) })
    next.reset().fadeIn(0.25).play()
    return () => { next.fadeOut(0.25) }
  }, [activeClip, actions, names])

  // Play/pause and speed apply to the whole mixer.
  useEffect(() => { mixer.timeScale = playing ? speed : 0 }, [mixer, playing, speed])

  // Dispose cached GLTF when the model is replaced.
  useEffect(() => () => useGLTF.clear(url), [url])

  return (
    <group ref={group}>
      <group scale={fit.scale} position={fit.offset}>
        <primitive object={gltf.scene} />
      </group>
    </group>
  )
}

/** Renders one frame and downloads it as PNG when captureNonce changes. */
function Capture() {
  const { gl, scene, camera } = useThree()
  const nonce = useStore((s) => s.captureNonce)
  useEffect(() => {
    if (!nonce) return
    const render = getCaptureRender()
    if (render) render()
    else gl.render(scene, camera)
    gl.domElement.toBlob((blob) => {
      if (!blob) return
      const a = document.createElement('a')
      a.href = URL.createObjectURL(blob)
      a.download = 'model-studio.png'
      a.click()
      setTimeout(() => URL.revokeObjectURL(a.href), 2000)
    }, 'image/png')
  }, [nonce, gl, scene, camera])
  return null
}

/** Glow: renders the scene through a bloom pass. Mounted only while bloom is switched on. */
function Bloom() {
  const { gl, scene, camera, size } = useThree()
  const strength = useStore((s) => s.bloomStrength)
  const radius = useStore((s) => s.bloomRadius)
  const threshold = useStore((s) => s.bloomThreshold)

  const fx = useMemo(() => {
    const dpr = gl.getPixelRatio()
    const target = new THREE.WebGLRenderTarget(
      Math.max(1, Math.floor(size.width * dpr)), Math.max(1, Math.floor(size.height * dpr)),
      { type: THREE.HalfFloatType, samples: 4 },
    )
    const composer = new EffectComposer(gl, target)
    composer.addPass(new RenderPass(scene, camera))
    const bloom = new UnrealBloomPass(new THREE.Vector2(size.width, size.height), 0.6, 0.4, 0.9)
    composer.addPass(bloom)
    composer.addPass(new OutputPass())
    return { composer, bloom }
    // size is applied by the effect below so the composer is not rebuilt on every resize
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gl, scene, camera])

  useEffect(() => {
    fx.composer.setPixelRatio(gl.getPixelRatio())
    fx.composer.setSize(size.width, size.height)
  }, [fx, gl, size.width, size.height])

  useEffect(() => {
    fx.bloom.strength = strength
    fx.bloom.radius = radius
    fx.bloom.threshold = threshold
  }, [fx, strength, radius, threshold])

  useEffect(() => {
    setCaptureRender(() => fx.composer.render())
    return () => {
      setCaptureRender(null)
      fx.bloom.dispose()
      fx.composer.dispose()
    }
  }, [fx])

  // Priority 1 takes over the render loop from R3F while this component is mounted.
  useFrame(() => { fx.composer.render() }, 1)
  return null
}

function makeSprite(): THREE.CanvasTexture {
  const c = document.createElement('canvas')
  c.width = c.height = 64
  const g = c.getContext('2d')
  if (g) {
    const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32)
    grad.addColorStop(0, 'rgba(255,255,255,1)')
    grad.addColorStop(0.35, 'rgba(255,255,255,0.55)')
    grad.addColorStop(1, 'rgba(255,255,255,0)')
    g.fillStyle = grad
    g.fillRect(0, 0, 64, 64)
  }
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

function ParticleLayer(props: {
  preset: 'sparkles' | 'aura' | 'embers' | 'snow'; count: number; size: number; speed: number; color: string
  height: number; radius: number
}) {
  const { preset, count, size, speed, color, height, radius } = props
  const field = useMemo(() => createParticleField(preset, count, { height, radius }), [preset, count, height, radius])
  const geometry = useMemo(() => {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(field.positions, 3).setUsage(THREE.DynamicDrawUsage))
    g.setAttribute('color', new THREE.BufferAttribute(field.colors, 3).setUsage(THREE.DynamicDrawUsage))
    return g
  }, [field])
  const sprite = useMemo(() => makeSprite(), [])
  useEffect(() => () => geometry.dispose(), [geometry])
  useEffect(() => () => sprite.dispose(), [sprite])
  useEffect(() => { setTint(field, color) }, [field, color])
  useFrame((_, dt) => {
    stepParticles(field, Math.min(dt, 0.05) * speed)
    geometry.attributes.position.needsUpdate = true
    geometry.attributes.color.needsUpdate = true
  })
  return (
    <points geometry={geometry} frustumCulled={false}>
      <pointsMaterial map={sprite} size={size} vertexColors transparent depthWrite={false}
        blending={THREE.AdditiveBlending} sizeAttenuation />
    </points>
  )
}

function Particles() {
  const p = useStore((s) => s.particles)
  const bounds = useStore((s) => s.bounds)
  if (p.preset === 'off') return null
  return <ParticleLayer preset={p.preset} count={p.count} size={p.size} speed={p.speed} color={p.color}
    height={bounds.height} radius={bounds.radius} />
}

function Rig({ height }: { height: number }) {
  const ref = useRef<OrbitControlsImpl>(null)
  const camera = useThree((s) => s.camera)
  const resetNonce = useStore((s) => s.resetNonce)
  const zoomNonce = useStore((s) => s.zoomNonce)
  const autoRotate = useStore((s) => s.autoRotate)
  useEffect(() => {
    camera.position.copy(HOME)
    ref.current?.target.set(0, height / 2, 0)
    ref.current?.update()
  }, [camera, height, resetNonce])

  // Zoom buttons: move the camera along its line of sight to the target.
  useEffect(() => {
    const ctl = ref.current
    if (!zoomNonce || !ctl) return
    const offset = camera.position.clone().sub(ctl.target)
    const next = zoomDistance(offset.length(), useStore.getState().zoomDir, MIN_DISTANCE, MAX_DISTANCE)
    camera.position.copy(ctl.target).add(offset.setLength(next))
    ctl.update()
  }, [camera, zoomNonce])

  return (
    <OrbitControls ref={ref} makeDefault enableDamping dampingFactor={0.08}
      minDistance={MIN_DISTANCE} maxDistance={MAX_DISTANCE} maxPolarAngle={Math.PI * 0.499}
      autoRotate={autoRotate} autoRotateSpeed={1.2} />
  )
}

export default function Scene() {
  const { source, env, exposure, shadows, grid, background, bloom } = useStore()
  const setError = useStore((s) => s.setError)
  const setBounds = useStore((s) => s.setBounds)
  const height = useStore((s) => s.bounds.height)

  return (
    <Canvas
      key={source?.url ?? 'empty'}
      camera={{ position: HOME.toArray(), fov: 40, near: 0.05, far: 200 }}
      dpr={[1, 2]}
      gl={{ antialias: true, toneMapping: THREE.ACESFilmicToneMapping }}
      onCreated={({ gl }) => { gl.toneMappingExposure = exposure }}
      style={{ background }}
    >
      <color attach="background" args={[background]} />
      <ExposureSync value={exposure} />
      <Suspense fallback={null}>
        <Environment preset={env} />
        <directionalLight position={[3, 5, 2]} intensity={0.6} />
        {source && (
          <ErrorBoundary onError={setError}>
            <Suspense fallback={null}>
              <Model url={source.url} onReady={setBounds} />
            </Suspense>
          </ErrorBoundary>
        )}
      </Suspense>
      {source && <Particles />}
      {shadows && <ContactShadows position={[0, 0.001, 0]} opacity={0.55} scale={8} blur={2.4} far={3} />}
      {grid && (
        <Grid position={[0, 0, 0]} args={[20, 20]} cellSize={0.5} sectionSize={2.5}
          cellColor="#2a3144" sectionColor="#3d4764" fadeDistance={14} fadeStrength={1.5} infiniteGrid />
      )}
      <Rig height={height} />
      {bloom && <Bloom />}
      <Capture />
    </Canvas>
  )
}

function ExposureSync({ value }: { value: number }) {
  const gl = useThree((s) => s.gl)
  useEffect(() => { gl.toneMappingExposure = value }, [gl, value])
  return null
}
