import { useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { PALETTE } from './palette'
import { rng } from './species'

const ISLAND_R = 11.5
const FLAT_R = 8.8

/** Gentle mounds toward the rim; the clearing in the middle stays flat for the trees. */
function heightAt(x: number, z: number) {
  const r = Math.hypot(x, z)
  const edge = THREE.MathUtils.smoothstep(r, FLAT_R, ISLAND_R)
  const n = Math.sin(x * 0.9) * Math.cos(z * 0.7) * 0.5 + Math.sin(x * 2.1 + z * 1.7) * 0.2
  return edge * (0.25 + n * 0.35) - THREE.MathUtils.smoothstep(r, ISLAND_R - 0.6, ISLAND_R) * 0.35
}

export function Island({ avoid }: { avoid: [number, number, number][] }) {
  const ground = useMemo(() => {
    const rings = 28
    const segs = 120
    const pos: number[] = []
    const col: number[] = []
    const idx: number[] = []
    const moss = new THREE.Color(PALETTE.moss)
    const deep = new THREE.Color('#122A1F')
    const lit = new THREE.Color('#2C5A3C')
    const c = new THREE.Color()
    pos.push(0, 0, 0)
    col.push(...moss.toArray())
    for (let r = 1; r <= rings; r++) {
      const rad = (r / rings) * ISLAND_R
      for (let s = 0; s < segs; s++) {
        const a = (s / segs) * Math.PI * 2
        const x = Math.cos(a) * rad
        const z = Math.sin(a) * rad
        pos.push(x, heightAt(x, z), z)
        const k = 0.5 + 0.5 * Math.sin(x * 0.6 + z * 0.4) * Math.cos(z * 0.5)
        c.copy(deep).lerp(moss, 0.55 + 0.45 * (1 - rad / ISLAND_R)).lerp(lit, k * 0.35 * (1 - rad / ISLAND_R))
        col.push(c.r, c.g, c.b)
      }
    }
    for (let s = 0; s < segs; s++) idx.push(0, 1 + ((s + 1) % segs), 1 + s)
    for (let r = 1; r < rings; r++) {
      for (let s = 0; s < segs; s++) {
        const a = 1 + (r - 1) * segs + s
        const b = 1 + (r - 1) * segs + ((s + 1) % segs)
        const c2 = 1 + r * segs + s
        const d = 1 + r * segs + ((s + 1) % segs)
        idx.push(a, b, c2, b, d, c2)
      }
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3))
    g.setIndex(idx)
    g.computeVertexNormals()
    return g
  }, [])

  const rock = useMemo(() => {
    const g = new THREE.ConeGeometry(ISLAND_R, 7.5, 14, 5, true)
    g.rotateX(Math.PI)
    g.translate(0, -3.75 - 0.3, 0)
    const p = g.attributes.position
    const R = rng('rock')
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i)
      if (y > -0.5) continue
      const k = 0.82 + R() * 0.3
      p.setXYZ(i, p.getX(i) * k, y + (R() - 0.5) * 0.6, p.getZ(i) * k)
    }
    g.computeVertexNormals()
    return g
  }, [])

  return (
    <group>
      <mesh geometry={ground} receiveShadow>
        <meshStandardMaterial vertexColors roughness={0.95} flatShading />
      </mesh>
      <mesh geometry={rock}>
        <meshStandardMaterial color="#1A2420" roughness={1} flatShading side={THREE.DoubleSide} />
      </mesh>
      <Grass avoid={avoid} />
      <Stones />
      <Pond />
    </group>
  )
}

function Grass({ avoid }: { avoid: [number, number, number][] }) {
  const mesh = useRef<THREE.InstancedMesh>(null)
  const count = 900
  const blades = useMemo(() => {
    const R = rng('grass')
    const out: { x: number; z: number; s: number; r: number; c: THREE.Color }[] = []
    const base = new THREE.Color(PALETTE.growth)
    const dark = new THREE.Color(PALETTE.moss)
    const gold = new THREE.Color(PALETTE.gold)
    while (out.length < count) {
      const a = R() * Math.PI * 2
      const d = Math.sqrt(R()) * (ISLAND_R - 0.8)
      const x = Math.cos(a) * d
      const z = Math.sin(a) * d
      if (avoid.some(([ax, , az]) => Math.hypot(ax - x, az - z) < 1.1)) continue
      if (Math.hypot(x - 5.6, z - 6.4) < 1.9) continue
      const c = dark.clone().lerp(base, 0.25 + R() * 0.45)
      if (R() < 0.08) c.lerp(gold, 0.5)
      out.push({ x, z, s: 0.5 + R() * 0.9, r: R() * Math.PI, c })
    }
    return out
  }, [avoid])

  useLayoutEffect(() => {
    {
      if (!mesh.current) return
      const d = new THREE.Object3D()
      blades.forEach((b, i) => {
        d.position.set(b.x, heightAt(b.x, b.z) + 0.12 * b.s, b.z)
        d.rotation.set(0, b.r, 0)
        d.scale.set(b.s, b.s, b.s)
        d.updateMatrix()
        mesh.current!.setMatrixAt(i, d.matrix)
        mesh.current!.setColorAt(i, b.c)
      })
      mesh.current.instanceMatrix.needsUpdate = true
      if (mesh.current.instanceColor) mesh.current.instanceColor.needsUpdate = true
    }
  }, [blades])

  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, count]} receiveShadow>
      <coneGeometry args={[0.05, 0.26, 3]} />
      <meshStandardMaterial roughness={0.9} flatShading />
    </instancedMesh>
  )
}

function Stones() {
  const stones = useMemo(() => {
    const R = rng('stones')
    return Array.from({ length: 14 }, () => {
      const a = R() * Math.PI * 2
      const d = 8.6 + R() * 2.2
      return { p: [Math.cos(a) * d, 0, Math.sin(a) * d] as const, s: 0.2 + R() * 0.5, r: R() * 3 }
    })
  }, [])
  return (
    <>
      {stones.map((s, i) => (
        <mesh key={i} position={[s.p[0], heightAt(s.p[0], s.p[2]) + s.s * 0.3, s.p[2]]} rotation={[s.r, s.r * 2, 0]} scale={[s.s, s.s * 0.7, s.s]} castShadow>
          <dodecahedronGeometry args={[1, 0]} />
          <meshStandardMaterial color="#3A4A42" roughness={0.9} flatShading />
        </mesh>
      ))}
    </>
  )
}

/** A still pool at the front of the clearing that catches the sky. */
function Pond() {
  const mat = useRef<THREE.MeshPhysicalMaterial>(null)
  useFrame(({ clock }) => {
    if (mat.current) mat.current.emissiveIntensity = 0.18 + Math.sin(clock.elapsedTime * 0.8) * 0.04
  })
  return (
    <mesh position={[5.6, 0.035, 6.4]} rotation={[-Math.PI / 2, 0, 0.4]} scale={[1, 0.62, 1]} receiveShadow>
      <circleGeometry args={[1.7, 40]} />
      <meshPhysicalMaterial ref={mat} color="#0E2A2A" roughness={0.3} metalness={0.5} clearcoat={0.6} clearcoatRoughness={0.3} emissive="#2E6B5A" emissiveIntensity={0.18} />
    </mesh>
  )
}

export { heightAt }
