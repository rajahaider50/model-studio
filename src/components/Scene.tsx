import { Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { Canvas, useThree } from '@react-three/fiber'
import { ContactShadows, Environment, Grid, OrbitControls, useAnimations, useGLTF } from '@react-three/drei'
import * as THREE from 'three'
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib'
import { useStore } from '../store'
import { computeFit, computeStats } from '../lib/modelStats'
import { ErrorBoundary } from './ErrorBoundary'

const HOME = new THREE.Vector3(3.2, 2.2, 4.2)

function Model({ url, onReady }: { url: string; onReady: (h: number) => void }) {
  const gltf = useGLTF(url)
  const group = useRef<THREE.Group>(null)
  const { actions, names, mixer } = useAnimations(gltf.animations, group)
  const { activeClip, playing, speed } = useStore()
  const setClips = useStore((s) => s.setClips)
  const setStats = useStore((s) => s.setStats)

  const fit = useMemo(() => computeFit(gltf.scene), [gltf.scene])

  // Publish stats + clip list once per loaded model.
  useEffect(() => {
    setStats(computeStats(gltf.scene, gltf.animations))
    setClips(gltf.animations.map((a) => a.name))
    onReady(fit.height)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gltf])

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
    gl.render(scene, camera)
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

function Rig({ height }: { height: number }) {
  const ref = useRef<OrbitControlsImpl>(null)
  const camera = useThree((s) => s.camera)
  const resetNonce = useStore((s) => s.resetNonce)
  const autoRotate = useStore((s) => s.autoRotate)
  useEffect(() => {
    camera.position.copy(HOME)
    ref.current?.target.set(0, height / 2, 0)
    ref.current?.update()
  }, [camera, height, resetNonce])
  return (
    <OrbitControls ref={ref} makeDefault enableDamping dampingFactor={0.08}
      minDistance={0.8} maxDistance={20} maxPolarAngle={Math.PI * 0.499}
      autoRotate={autoRotate} autoRotateSpeed={1.2} />
  )
}

export default function Scene() {
  const { source, env, exposure, shadows, grid, background } = useStore()
  const setError = useStore((s) => s.setError)
  const [height, setHeight] = useState(1)

  return (
    <Canvas
      key={source?.url ?? 'empty'}
      camera={{ position: HOME.toArray(), fov: 40, near: 0.05, far: 200 }}
      dpr={[1, 2]}
      gl={{ antialias: true, toneMapping: THREE.ACESFilmicToneMapping }}
      onCreated={({ gl }) => { gl.toneMappingExposure = exposure }}
      style={{ background }}
    >
      <ExposureSync value={exposure} />
      <Suspense fallback={null}>
        <Environment preset={env} />
        <directionalLight position={[3, 5, 2]} intensity={0.6} />
        {source && (
          <ErrorBoundary onError={setError}>
            <Suspense fallback={null}>
              <Model url={source.url} onReady={setHeight} />
            </Suspense>
          </ErrorBoundary>
        )}
      </Suspense>
      {shadows && <ContactShadows position={[0, 0.001, 0]} opacity={0.55} scale={8} blur={2.4} far={3} />}
      {grid && (
        <Grid position={[0, 0, 0]} args={[20, 20]} cellSize={0.5} sectionSize={2.5}
          cellColor="#2a3144" sectionColor="#3d4764" fadeDistance={14} fadeStrength={1.5} infiniteGrid />
      )}
      <Rig height={height} />
      <Capture />
    </Canvas>
  )
}

function ExposureSync({ value }: { value: number }) {
  const gl = useThree((s) => s.gl)
  useEffect(() => { gl.toneMappingExposure = value }, [gl, value])
  return null
}
