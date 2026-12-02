import { useMemo } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'

const vert = /* glsl */ `
  uniform float uTime;
  uniform float uSize;
  uniform float uSpeed;
  uniform vec3 uScale;
  attribute float aSeed;
  varying float vFade;
  void main() {
    vec3 p = position;
    float t = uTime * uSpeed + aSeed * 10.0;
    p.y = mod(p.y + t * 0.12, 1.0) - 0.5;
    p.x += sin(t * 0.7 + aSeed * 6.0) * 0.06;
    p.z += cos(t * 0.6 + aSeed * 4.0) * 0.06;
    vFade = sin((p.y + 0.5) * 3.14159) * (0.6 + 0.4 * sin(t * 2.0 + aSeed * 20.0));
    vec4 mv = modelViewMatrix * vec4(p * uScale, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = uSize * (0.6 + aSeed) * (12.0 / max(-mv.z, 0.5));
  }
`
const frag = /* glsl */ `
  uniform vec3 uColor;
  uniform float uOpacity;
  varying float vFade;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    float a = (1.0 - smoothstep(0.0, 0.5, d));
    a = a * a * max(vFade, 0.0) * uOpacity;
    gl_FragColor = vec4(uColor * 2.2, a);
  }
`

/** Drifting points of light: fireflies over the clearing, new growth over rising trees. */
export function Motes({ count, scale, position, size = 2.5, speed = 0.4, color, opacity = 1 }: {
  count: number
  scale: [number, number, number]
  position?: [number, number, number]
  size?: number
  speed?: number
  color: string
  opacity?: number
}) {
  const geo = useMemo(() => {
    const g = new THREE.BufferGeometry()
    const pos = new Float32Array(count * 3)
    const seed = new Float32Array(count)
    for (let i = 0; i < count; i++) {
      pos[i * 3] = Math.random() - 0.5
      pos[i * 3 + 1] = Math.random()
      pos[i * 3 + 2] = Math.random() - 0.5
      seed[i] = Math.random()
    }
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1))
    return g
  }, [count])
  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uSize: { value: size },
      uSpeed: { value: speed },
      uScale: { value: new THREE.Vector3(...scale) },
      uColor: { value: new THREE.Color(color) },
      uOpacity: { value: opacity },
    }),
    [size, speed, scale, color, opacity],
  )
  useFrame(({ clock }) => (uniforms.uTime.value = clock.elapsedTime))
  return (
    <points geometry={geo} position={position} frustumCulled={false}>
      <shaderMaterial uniforms={uniforms} vertexShader={vert} fragmentShader={frag} transparent depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
    </points>
  )
}
