import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { correlation, type Coin } from '../data/market'
import { isStable } from '../data/store'
import { PALETTE } from './palette'

const vert = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`
const frag = /* glsl */ `
  uniform float uTime;
  uniform float uStrength;
  uniform float uOffset;
  uniform float uFocus;
  uniform vec3 uColor;
  varying vec2 vUv;
  void main() {
    float flow = fract(vUv.x * 2.5 - uTime * 0.35 + uOffset);
    float pulse = smoothstep(0.82, 1.0, flow) * (1.0 - smoothstep(0.98, 1.0, flow));
    float ends = smoothstep(0.0, 0.08, vUv.x) * (1.0 - smoothstep(0.92, 1.0, vUv.x));
    float a = (0.2 + pulse * 1.1) * uStrength * ends * uFocus;
    gl_FragColor = vec4(uColor * (1.0 + pulse * 2.5), a);
  }
`

type Link = { a: number; b: number; corr: number }

/**
 * Roots join coins whose hourly prices moved together over the past week.
 * Brighter, thicker roots mean a stronger correlation; light pulses along them.
 */
export function Roots({ coins, positions, focusId }: { coins: Coin[]; positions: [number, number, number][]; focusId: string | null }) {
  const links = useMemo<Link[]>(() => {
    const all: Link[] = []
    for (let i = 0; i < coins.length; i++) {
      for (let j = i + 1; j < coins.length; j++) {
        if (isStable(coins[i]) || isStable(coins[j])) continue
        all.push({ a: i, b: j, corr: correlation(coins[i].sparkline, coins[j].sparkline) })
      }
    }
    all.sort((x, y) => y.corr - x.corr)
    const degree = new Map<number, number>()
    const picked: Link[] = []
    for (const l of all) {
      if (l.corr < 0.35) break
      if ((degree.get(l.a) ?? 0) >= 3 || (degree.get(l.b) ?? 0) >= 3) continue
      picked.push(l)
      degree.set(l.a, (degree.get(l.a) ?? 0) + 1)
      degree.set(l.b, (degree.get(l.b) ?? 0) + 1)
      if (picked.length >= 13) break
    }
    // The stablecoins grow their own shallow root together: pegged to the same dollar.
    const stables = coins.map((c, i) => (isStable(c) ? i : -1)).filter((i) => i >= 0)
    for (let k = 1; k < stables.length; k++) picked.push({ a: stables[k - 1], b: stables[k], corr: 0.6 })
    return picked
  }, [coins])

  return (
    <group>
      {links.map((l, i) => (
        <Root key={`${coins[l.a].id}-${coins[l.b].id}`} from={positions[l.a]} to={positions[l.b]} corr={l.corr} offset={i * 0.37}
          dim={focusId !== null && coins[l.a].id !== focusId && coins[l.b].id !== focusId}
          color={isStable(coins[l.a]) ? '#7FD6B0' : PALETTE.gold} />
      ))}
    </group>
  )
}

function Root({ from, to, corr, offset, dim, color }: { from: [number, number, number]; to: [number, number, number]; corr: number; offset: number; dim: boolean; color: string }) {
  const mat = useRef<THREE.ShaderMaterial>(null)
  const geo = useMemo(() => {
    const a = new THREE.Vector3(from[0], 0.03, from[2])
    const b = new THREE.Vector3(to[0], 0.03, to[2])
    const mid = a.clone().lerp(b, 0.5)
    const side = new THREE.Vector3(-(b.z - a.z), 0, b.x - a.x).normalize().multiplyScalar(a.distanceTo(b) * 0.18 * (offset % 0.74 > 0.37 ? 1 : -1))
    const pts = [a, a.clone().lerp(mid, 0.5).add(side.clone().multiplyScalar(0.6)), mid.clone().add(side), mid.clone().lerp(b, 0.5).add(side.clone().multiplyScalar(0.4)), b]
    pts.forEach((p, k) => { if (k > 0 && k < pts.length - 1) p.y = 0.04 })
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 90, 0.022 + corr * 0.03, 6, false)
  }, [from, to, corr, offset])
  const uniforms = useMemo(
    () => ({ uTime: { value: 0 }, uStrength: { value: 0.5 + corr * 0.7 }, uOffset: { value: offset }, uFocus: { value: 1 }, uColor: { value: new THREE.Color(color) } }),
    [corr, offset, color],
  )
  useFrame(({ clock }, dt) => {
    uniforms.uTime.value = clock.elapsedTime
    uniforms.uFocus.value = THREE.MathUtils.damp(uniforms.uFocus.value, dim ? 0.15 : clock.elapsedTime < 3 ? 0 : 1, 2, dt)
  })
  return (
    <mesh geometry={geo}>
      <shaderMaterial ref={mat} uniforms={uniforms} vertexShader={vert} fragmentShader={frag} transparent depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
    </mesh>
  )
}
