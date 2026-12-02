import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { useForest } from '../data/store'
import { PALETTE } from './palette'

/** Where the sun sits for a point on the timeline: rising at 7 days ago, setting now. */
export function sunDirection(t: number, out = new THREE.Vector3()) {
  const a = THREE.MathUtils.lerp(0.18, Math.PI - 0.22, t)
  return out.set(-Math.cos(a), Math.sin(a) * 0.75 + 0.08, -0.55).normalize()
}

const skyVert = /* glsl */ `
  varying vec3 vDir;
  void main() {
    vDir = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`
const skyFrag = /* glsl */ `
  uniform vec3 uSun;
  uniform vec3 uTop;
  uniform vec3 uHorizon;
  uniform vec3 uGlow;
  varying vec3 vDir;
  void main() {
    vec3 d = normalize(vDir);
    float h = clamp(d.y * 0.5 + 0.5, 0.0, 1.0);
    vec3 col = mix(uHorizon, uTop, smoothstep(0.47, 0.72, h));
    float s = max(dot(d, normalize(uSun)), 0.0);
    col += uGlow * pow(s, 4.0) * 0.12 * (1.0 - smoothstep(0.5, 0.8, h));
    col += uGlow * pow(s, 16.0) * 0.4;
    col += uGlow * pow(s, 90.0) * 1.6;
    col += vec3(1.0, 0.93, 0.78) * smoothstep(0.9993, 0.9997, s) * 3.0;
    gl_FragColor = vec4(col, 1.0);
  }
`

export function Sky() {
  const mat = useRef<THREE.ShaderMaterial>(null)
  const uniforms = useMemo(
    () => ({
      uSun: { value: new THREE.Vector3() },
      uTop: { value: new THREE.Color('#050C09') },
      uHorizon: { value: new THREE.Color() },
      uGlow: { value: new THREE.Color() },
    }),
    [],
  )
  const dawnH = useMemo(() => new THREE.Color('#16302F'), [])
  const noonH = useMemo(() => new THREE.Color('#173328'), [])
  const duskH = useMemo(() => new THREE.Color('#1F3A30'), [])
  const dawnG = useMemo(() => new THREE.Color('#C98A8A'), [])
  const duskG = useMemo(() => new THREE.Color(PALETTE.gold), [])

  useFrame(() => {
    const t = useForest.getState().time
    sunDirection(t, uniforms.uSun.value)
    const hc = uniforms.uHorizon.value
    if (t < 0.5) hc.copy(dawnH).lerp(noonH, t * 2)
    else hc.copy(noonH).lerp(duskH, (t - 0.5) * 2)
    uniforms.uGlow.value.copy(dawnG).lerp(duskG, t)
  })

  return (
    <mesh scale={80} renderOrder={-1}>
      <sphereGeometry args={[1, 48, 24]} />
      <shaderMaterial ref={mat} uniforms={uniforms} vertexShader={skyVert} fragmentShader={skyFrag} side={THREE.BackSide} depthWrite={false} fog={false} />
    </mesh>
  )
}

export function Lights() {
  const sun = useRef<THREE.DirectionalLight>(null)
  const hemi = useRef<THREE.HemisphereLight>(null)
  const dir = useMemo(() => new THREE.Vector3(), [])
  const warm = useMemo(() => new THREE.Color('#FFC98A'), [])
  const cool = useMemo(() => new THREE.Color('#FFE9C8'), [])
  const dawn = useMemo(() => new THREE.Color('#F2B8A8'), [])

  useFrame(() => {
    const t = useForest.getState().time
    sunDirection(t, dir)
    if (sun.current) {
      sun.current.position.copy(dir).multiplyScalar(30)
      const elev = Math.max(0, dir.y)
      sun.current.intensity = 1.8 + elev * 1.8
      if (t < 0.5) sun.current.color.copy(dawn).lerp(cool, t * 2)
      else sun.current.color.copy(cool).lerp(warm, (t - 0.5) * 2)
    }
  })

  return (
    <>
      <hemisphereLight ref={hemi} args={['#A9D4BC', '#16261E', 1.0]} />
      <ambientLight intensity={0.12} color={PALETTE.growth} />
      <directionalLight
        ref={sun}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-14}
        shadow-camera-right={14}
        shadow-camera-top={14}
        shadow-camera-bottom={-14}
        shadow-camera-far={70}
        shadow-bias={-0.0004}
        shadow-normalBias={0.04}
      />
      {/* Cool rim from behind so canopies separate from the dark sky. */}
      <directionalLight position={[-6, 8, -14]} intensity={0.9} color="#7FB8A8" />
    </>
  )
}
