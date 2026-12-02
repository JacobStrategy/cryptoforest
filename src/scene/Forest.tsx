import { useEffect, useMemo, useRef } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import { CameraControls, Stars } from '@react-three/drei'
import { Motes } from './Motes'
import { Effects } from './Effects'
import * as THREE from 'three'
import { useForest } from '../data/store'
import { Tree } from './Tree'
import { Island } from './World'
import { Roots } from './Roots'
import { Lights, Sky } from './Atmosphere'
import { speciesFor } from './species'
import { PALETTE } from './palette'

/**
 * Bitcoin stands in the middle of the clearing. The rest ring it by rank:
 * the next four close in, the smaller five toward the edge, so the camera's
 * default view looks over the small trees onto the big ones.
 */
const SLOTS: [number, number][] = [
  [0, 0],
  [4.4, -1.8],
  [-4.4, -1.8],
  [-3.1, 3.5],
  [1.8, -5.2],
  [6.8, 1.8],
  [-7.6, -2.4],
  [-7.0, 1.0],
  [3.2, 4.4],
  [-0.4, 6.9],
]

const HOME = { pos: new THREE.Vector3(0, 10.5, 30), target: new THREE.Vector3(0, 1.4, 0) }

export function Forest() {
  return (
    <Canvas
      shadows
      dpr={[1, 2]}
      camera={{ position: [0, 16, 34], fov: 34, near: 0.1, far: 300 }}
      gl={{ antialias: true, powerPreference: 'high-performance' }}
      onPointerMissed={() => useForest.getState().select(null)}
    >
      <color attach="background" args={[PALETTE.forest]} />
      <fog attach="fog" args={['#0A1511', 34, 90]} />
      <Scene />
    </Canvas>
  )
}

function Scene() {
  const coins = useForest((s) => s.coins)
  const selectedId = useForest((s) => s.selectedId)
  const hoveredId = useForest((s) => s.hoveredId)
  const island = useRef<THREE.Group>(null)

  const layout = useMemo(() => {
    const maxCap = Math.max(...coins.map((c) => c.marketCap))
    return coins.map((c, i) => {
      const [x, z] = SLOTS[i] ?? [0, 0]
      return {
        coin: c,
        species: speciesFor(c.id, c.rank),
        position: [x, 0, z] as [number, number, number],
        baseScale: 0.48 + 0.72 * Math.pow(c.marketCap / maxCap, 0.42),
        maxCap,
        delay: 0.9 + i * 0.22,
      }
    })
  }, [coins])

  const positions = useMemo(() => layout.map((l) => l.position), [layout])

  useFrame(({ clock }) => {
    if (island.current) island.current.position.y = Math.sin(clock.elapsedTime * 0.4) * 0.12
  })

  return (
    <>
      <Sky />
      <Lights />
      <Stars radius={60} depth={20} count={1400} factor={2.6} saturation={0} fade speed={0.4} />
      <group ref={island}>
        <Island avoid={positions} />
        <Roots coins={coins} positions={positions} focusId={selectedId ?? hoveredId} />
        {layout.map((l) => (
          <Tree key={l.coin.id} {...l} />
        ))}
        <Motes count={80} scale={[22, 7, 22]} position={[0, 3.2, 0]} size={2.6} speed={0.25} color={PALETTE.gold} opacity={0.75} />
      </group>
      <Rig positions={positions} />
      {!new URLSearchParams(location.search).has('nofx') && <Effects />}
    </>
  )
}

/** Flies in from above on load, idles in a slow orbit, and glides to a tree when one is picked. */
function Rig({ positions }: { positions: [number, number, number][] }) {
  const controls = useRef<CameraControls>(null)
  const selectedId = useForest((s) => s.selectedId)
  const coins = useForest((s) => s.coins)
  const idle = useRef(0)

  useEffect(() => {
    const c = controls.current
    if (!c) return
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const narrow = window.innerWidth < 720
    const wide = window.innerWidth > 1000
    c.setFocalOffset(wide ? (selectedId ? 1.8 : -2.6) : 0, 0, 0, !reduced)
    const pos = HOME.pos.clone().multiplyScalar(narrow ? 1.45 : 1)
    if (selectedId) {
      const i = coins.findIndex((c2) => c2.id === selectedId)
      const p = positions[i]
      if (!p) return
      // Approach from the visitor's side of the clearing so the view never flips around.
      const dir = new THREE.Vector3(HOME.pos.x - p[0] * 0.4, 0, HOME.pos.z - p[2]).normalize()
      const eye = new THREE.Vector3(p[0], 0, p[2]).add(dir.multiplyScalar(narrow ? 16 : 12)).add(new THREE.Vector3(0, 4.6, 0))
      c.setLookAt(eye.x, eye.y, eye.z, p[0], 2.6, p[2], !reduced)
    } else {
      c.setLookAt(pos.x, pos.y, pos.z, HOME.target.x, HOME.target.y, HOME.target.z, !reduced)
    }
  }, [selectedId, coins, positions])

  useFrame((_, dt) => {
    const c = controls.current
    if (!c) return
    idle.current += dt
    if (!useForest.getState().selectedId && idle.current > 4) c.azimuthAngle += dt * 0.025
  })

  return (
    <CameraControls
      ref={controls}
      makeDefault
      smoothTime={0.9}
      minDistance={6}
      maxDistance={42}
      minPolarAngle={0.35}
      maxPolarAngle={Math.PI / 2.15}
      truckSpeed={0}
      onStart={() => (idle.current = 0)}
    />
  )
}
