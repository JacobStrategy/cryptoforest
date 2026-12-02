import { useMemo, useRef } from 'react'
import { useFrame, type ThreeEvent } from '@react-three/fiber'
import { Html } from '@react-three/drei'
import { Motes } from './Motes'
import * as THREE from 'three'
import { grow, type Mat } from './growth'
import type { Species } from './species'
import { useForest, coinAt } from '../data/store'
import { formatChange, formatPrice, type Coin } from '../data/market'
import { PALETTE } from './palette'

type Props = {
  coin: Coin
  species: Species
  position: [number, number, number]
  /** Size for the coin's market cap right now; scrubbing time rescales from here. */
  baseScale: number
  maxCap: number
  delay: number
}

const WITHER = new THREE.Color('#8C5A3C')
const easeOutBack = (x: number) => {
  const c1 = 1.4
  const c3 = c1 + 1
  return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2)
}

export function Tree({ coin, species, position, baseScale, maxCap, delay }: Props) {
  const blueprint = useMemo(() => grow(species.kind, coin.id), [species.kind, coin.id])
  const root = useRef<THREE.Group>(null)
  const sway = useRef<THREE.Group>(null)
  const seed = useRef<THREE.Mesh>(null)
  const ring = useRef<THREE.Mesh>(null)
  const foliage = useRef<(THREE.Mesh | null)[]>([])
  const label = useRef<HTMLDivElement>(null)
  const state = useRef({ scale: 0, health: 0, born: false, reveal: 0 })

  const selected = useForest((s) => s.selectedId === coin.id)
  const hovered = useForest((s) => s.hoveredId === coin.id)
  const time = useForest((s) => s.time)
  const select = useForest((s) => s.select)
  const hover = useForest((s) => s.hover)
  const now = coinAt(coin, time)

  const mats = useMemo(() => {
    const leaf = new THREE.Color(species.leaf)
    const glow = new THREE.Color(species.glow)
    const m: Record<Mat, THREE.Material> = {
      bark: new THREE.MeshStandardMaterial({ color: species.bark, roughness: 0.92, flatShading: true }),
      leaf: new THREE.MeshStandardMaterial({ color: leaf, roughness: 0.72, flatShading: true, emissive: leaf, emissiveIntensity: 0.06 }),
      leaf2: new THREE.MeshStandardMaterial({ color: species.leaf2 ? new THREE.Color(species.leaf2) : leaf.clone().offsetHSL(0.015, 0.02, species.kind === 'blossom' ? 0.08 : -0.08), roughness: 0.75, flatShading: true, emissive: leaf, emissiveIntensity: 0.04 }),
      glow: new THREE.MeshBasicMaterial({ color: glow.clone().multiplyScalar(1.5), toneMapped: false }),
      crystal: new THREE.MeshPhysicalMaterial({
        color: leaf, roughness: 0.22, metalness: 0.15, clearcoat: 0.8, clearcoatRoughness: 0.25,
        emissive: glow, emissiveIntensity: 0.35, flatShading: true, transparent: true, opacity: 0.94,
      }),
    }
    return m
  }, [species])

  const baseLeaf = useMemo(() => new THREE.Color(species.leaf), [species.leaf])
  const baseLeaf2 = useMemo(() => (mats.leaf2 as THREE.MeshStandardMaterial).color.clone(), [mats])
  const tmp = useMemo(() => new THREE.Color(), [])

  useFrame(({ clock }, dt) => {
    const t = clock.elapsedTime
    const st = state.current
    const local = t - delay
    // Seed falls, lands, then the tree grows out of it.
    if (seed.current) {
      const fall = THREE.MathUtils.clamp(local / 0.7, 0, 1)
      seed.current.position.y = 7 * (1 - fall * fall) + 0.12
      const gone = THREE.MathUtils.clamp((local - 0.8) / 0.4, 0, 1)
      seed.current.scale.setScalar(local < 0 ? 1e-4 : Math.max(1e-4, 1 - gone))
    }
    const g = THREE.MathUtils.clamp((local - 0.75) / 1.7, 0, 1)
    const grown = g >= 1
    const target = baseScale * Math.pow(Math.max(now.marketCap, 1) / Math.max(coin.marketCap, 1), 0.33)
    st.scale = grown ? THREE.MathUtils.damp(st.scale, target, 3, dt) : target * easeOutBack(g)
    st.health = THREE.MathUtils.damp(st.health, THREE.MathUtils.clamp(now.change24h / 8, -1, 1), 2.5, dt)
    st.reveal = THREE.MathUtils.damp(st.reveal, grown ? 1 : 0, 3, dt)

    if (root.current) {
      const s = Math.max(st.scale, 0.0001)
      root.current.scale.set(s, s, s)
    }
    const h = st.health
    const wither = Math.max(0, -h)
    if (sway.current) {
      const amp = 0.012 + (species.kind === 'bamboo' || species.kind === 'willow' ? 0.02 : 0)
      sway.current.rotation.z = Math.sin(t * 0.9 + position[0]) * amp + wither * 0.07
      sway.current.rotation.x = Math.cos(t * 0.7 + position[2]) * amp * 0.6
    }
    // Healthy trees fill out; trees in the red thin out and turn toward autumn.
    const fullness = 1 + 0.14 * h
    foliage.current.forEach((m, i) => {
      if (!m) return
      const p = blueprint.parts[i]
      const breathe = 1 + Math.sin(t * 1.3 + i) * 0.015
      m.scale.set(p.scl.x * fullness * breathe, p.scl.y * fullness * breathe, p.scl.z * fullness * breathe)
    })
    const leaf = mats.leaf as THREE.MeshStandardMaterial
    const leaf2 = mats.leaf2 as THREE.MeshStandardMaterial
    tmp.copy(baseLeaf).lerp(WITHER, wither * 0.75)
    if (h > 0) tmp.offsetHSL(0, 0.06 * h, 0.05 * h)
    leaf.color.copy(tmp)
    leaf.emissiveIntensity = 0.05 + Math.max(0, h) * 0.18
    leaf2.color.copy(baseLeaf2).lerp(WITHER, wither * 0.8)
    if (species.kind === 'crystal') {
      const c = mats.crystal as THREE.MeshPhysicalMaterial
      c.emissiveIntensity = 0.25 + Math.max(0, h) * 0.6 + Math.sin(t * 2) * 0.05
      c.color.copy(baseLeaf).lerp(WITHER, wither * 0.5)
    }
    if (ring.current) {
      const m = ring.current.material as THREE.MeshBasicMaterial
      const want = selected ? 0.9 : hovered ? 0.45 : 0
      m.opacity = THREE.MathUtils.damp(m.opacity, want, 6, dt)
      ring.current.rotation.z += dt * 0.25
    }
    if (label.current) {
      label.current.style.opacity = String(st.reveal)
      label.current.style.transform = `translateY(${(1 - st.reveal) * 8}px)`
    }
  })

  const onOver = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation()
    hover(coin.id)
    document.body.style.cursor = 'pointer'
  }
  const onOut = () => {
    if (useForest.getState().hoveredId === coin.id) hover(null)
    document.body.style.cursor = ''
  }
  const onClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation()
    select(selected ? null : coin.id)
  }

  const health = now.change24h
  const spread = blueprint.spread
  const leafCount = Math.round(Math.min(1, Math.max(0, -health / 6)) * 16)
  const sparkCount = Math.round(Math.min(1, Math.max(0, health / 5)) * 22)
  const capShare = coin.marketCap / maxCap

  return (
    <group position={position}>
      <mesh ref={seed} position={[0, 7, 0]} scale={1e-4}>
        <sphereGeometry args={[0.16, 16, 16]} />
        <meshBasicMaterial color={new THREE.Color(PALETTE.gold).multiplyScalar(3)} toneMapped={false} />
      </mesh>

      <mesh ref={ring} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.03, 0]}>
        <ringGeometry args={[baseScale * spread * 0.95, baseScale * spread * 1.0, 64, 1, 0, Math.PI * 1.7]} />
        <meshBasicMaterial color={new THREE.Color(species.glow).multiplyScalar(1.6)} transparent opacity={0} toneMapped={false} depthWrite={false} />
      </mesh>

      <group ref={root} scale={1e-4}>
        <group ref={sway} onPointerOver={onOver} onPointerOut={onOut} onClick={onClick}>
          {blueprint.parts.map((p, i) => (
            <mesh
              key={i}
              ref={(m) => {
                foliage.current[i] = p.foliage ? m : null
              }}
              geometry={p.geo}
              material={mats[p.mat]}
              position={p.pos}
              quaternion={p.quat}
              scale={p.scl}
              castShadow
              receiveShadow={p.mat === 'bark'}
            />
          ))}
          {/* Invisible hit volume so the whole tree is easy to pick. */}
          <mesh position={[0, blueprint.height / 2, 0]} visible={false}>
            <cylinderGeometry args={[spread, spread * 0.6, blueprint.height, 8]} />
          </mesh>
        </group>
        {leafCount > 0 && <FallingLeaves count={leafCount} spread={spread} top={blueprint.canopy.y} />}
        {sparkCount > 0 && (
          <Motes
            count={sparkCount}
            scale={[spread * 2.2, blueprint.height * 0.9, spread * 2.2]}
            position={[0, blueprint.canopy.y, 0]}
            size={2.2 + capShare * 1.5}
            speed={0.5}
            color={species.glow}
            opacity={0.9}
          />
        )}
        <Html position={[0, blueprint.height + 0.55, 0]} center zIndexRange={[20, 0]} style={{ pointerEvents: 'none' }}>
          <div ref={label} className={`tag${selected ? ' is-selected' : ''}${hovered ? ' is-hovered' : ''}`} style={{ opacity: 0 }}>
            <span className="tag-sym">{coin.symbol}</span>
            <span className="tag-price">{formatPrice(now.price)}</span>
            <span className={`tag-chg ${health >= 0 ? 'up' : 'down'}`}>{formatChange(health)}</span>
          </div>
        </Html>
      </group>
    </group>
  )
}

/** Leaves drift down from trees whose coin is falling. */
function FallingLeaves({ count, spread, top }: { count: number; spread: number; top: number }) {
  const mesh = useRef<THREE.InstancedMesh>(null)
  const seeds = useMemo(
    () => Array.from({ length: count }, () => ({ x: (Math.random() - 0.5) * spread * 2, z: (Math.random() - 0.5) * spread * 2, phase: Math.random() * 10, speed: 0.35 + Math.random() * 0.35 })),
    [count, spread],
  )
  const dummy = useMemo(() => new THREE.Object3D(), [])
  useFrame(({ clock }) => {
    if (!mesh.current) return
    const t = clock.elapsedTime
    seeds.forEach((s, i) => {
      const cycle = ((t * s.speed + s.phase) % 1 + 1) % 1
      dummy.position.set(s.x + Math.sin(t * 1.5 + s.phase) * 0.35, top * (1 - cycle), s.z + Math.cos(t + s.phase) * 0.2)
      dummy.rotation.set(t * 2 + s.phase, t + s.phase, t * 1.3)
      dummy.scale.setScalar(Math.max(1e-3, cycle > 0.94 ? (1 - cycle) / 0.06 : 1))
      dummy.updateMatrix()
      mesh.current!.setMatrixAt(i, dummy.matrix)
    })
    mesh.current.instanceMatrix.needsUpdate = true
  })
  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, count]}>
      <planeGeometry args={[0.14, 0.09]} />
      <meshStandardMaterial color={PALETTE.decay} side={THREE.DoubleSide} emissive={PALETTE.decay} emissiveIntensity={0.3} />
    </instancedMesh>
  )
}
