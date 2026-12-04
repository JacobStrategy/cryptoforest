import { Suspense, useEffect, useMemo, useRef } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Html, useGLTF } from '@react-three/drei'
import * as THREE from 'three'
import { useForest } from '../data/store'
import { MODELS, placeTrees, type Placed } from './layout'
import { makeSky, skyAt } from './sky'
import { PriceTag } from '../ui/PriceTag'

const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

export function Hero() {
  return (
    <Canvas
      shadows
      dpr={[1, 2]}
      camera={{ fov: 30, near: 0.1, far: 900, position: [-4, 2.2, 52] }}
      gl={{ antialias: true, powerPreference: 'high-performance', toneMapping: THREE.ACESFilmicToneMapping }}
      onPointerMissed={() => useForest.getState().select(null)}
    >
      <Scene />
    </Canvas>
  )
}

/** Shared grade so sky, fog and lights move together as the sun is scrubbed. */
const grade = makeSky()

function Scene() {
  const coins = useForest((s) => s.coins)
  const trees = useMemo(() => placeTrees(coins), [coins])
  return (
    <>
      <Atmosphere />
      <Ground />
      <Suspense fallback={null}>
        {trees.map((t, i) => (
          <Tree key={t.coin.id} t={t} order={i} />
        ))}
      </Suspense>
      <Rig trees={trees} />
    </>
  )
}

const skyVert = /* glsl */ `
  varying vec3 vDir;
  void main() {
    vDir = normalize(position);
    vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    gl_Position = p.xyww;
  }
`
const skyFrag = /* glsl */ `
  uniform vec3 uTop, uMid, uHorizon, uSun, uSunCol;
  uniform float uSunUp;
  varying vec3 vDir;
  void main() {
    vec3 d = normalize(vDir);
    float y = d.y;
    vec3 col = mix(uHorizon, uMid, smoothstep(0.0, 0.2, y));
    col = mix(col, uTop, smoothstep(0.16, 0.62, y));
    float s = max(dot(d, uSun), 0.0);
    col += uSunCol * (pow(s, 6.0) * 0.35 + pow(s, 48.0) * 0.6) * uSunUp * (1.0 - smoothstep(0.0, 0.5, y));
    col += vec3(1.0, 0.95, 0.82) * smoothstep(0.9994, 0.9998, s) * 2.5 * uSunUp;
    if (y < 0.0) col = uHorizon;
    gl_FragColor = vec4(col, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`

function Atmosphere() {
  const { scene, gl } = useThree()
  const sun = useRef<THREE.DirectionalLight>(null)
  const fill = useRef<THREE.DirectionalLight>(null)
  const hemi = useRef<THREE.HemisphereLight>(null)
  const shown = useRef(useForest.getState().hour)
  const born = useRef(performance.now())
  const uniforms = useMemo(
    () => ({
      uTop: { value: new THREE.Color() }, uMid: { value: new THREE.Color() }, uHorizon: { value: new THREE.Color() },
      uSun: { value: new THREE.Vector3() }, uSunCol: { value: new THREE.Color() }, uSunUp: { value: 1 },
    }),
    [],
  )
  const fog = useMemo(() => new THREE.FogExp2('#C8964F', 0.0075), [])
  useEffect(() => {
    scene.fog = fog
    return () => { scene.fog = null }
  }, [scene, fog])

  useFrame((_, dt) => {
    // Sky, sun angle and light regrade over ~900ms after the scrubber moves.
    const target = useForest.getState().hour
    shown.current += (target - shown.current) * (1 - Math.exp(-dt * 4.5))
    skyAt(shown.current, grade)
    uniforms.uTop.value.copy(grade.top)
    uniforms.uMid.value.copy(grade.mid)
    uniforms.uHorizon.value.copy(grade.horizon)
    uniforms.uSun.value.copy(grade.dir)
    uniforms.uSunCol.value.copy(grade.sun)
    uniforms.uSunUp.value = THREE.MathUtils.smoothstep(grade.dir.y, -0.05, 0.08) * (shown.current > 5.5 && shown.current < 20 ? 1 : 0)
    fog.color.copy(grade.fog)
    if (sun.current) {
      sun.current.position.copy(grade.dir).multiplyScalar(60).add(new THREE.Vector3(4, 0, -2))
      sun.current.color.copy(grade.sun)
      sun.current.intensity = grade.sunI
    }
    if (fill.current) fill.current.intensity = grade.fillI
    if (hemi.current) {
      hemi.current.intensity = grade.hemiI
      hemi.current.color.copy(grade.mid).lerp(grade.horizon, 0.35)
    }
    // Scene in: exposure rises from 0 over 1.6s.
    const k = reduced() ? 1 : Math.min(1, (performance.now() - born.current) / 1600)
    gl.toneMappingExposure = grade.exposure * (1 - Math.pow(1 - k, 3))
  })

  return (
    <>
      <mesh scale={800} renderOrder={-1} frustumCulled={false}>
        <sphereGeometry args={[1, 48, 24]} />
        <shaderMaterial uniforms={uniforms} vertexShader={skyVert} fragmentShader={skyFrag} side={THREE.BackSide} depthWrite={false} />
      </mesh>
      <hemisphereLight ref={hemi} args={['#2A3424', '#3A3320', 0.9]} />
      <directionalLight
        ref={sun}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-40}
        shadow-camera-right={40}
        shadow-camera-top={30}
        shadow-camera-bottom={-30}
        shadow-camera-far={160}
        shadow-bias={-0.0004}
        shadow-normalBias={0.05}
      />
      {/* Warm bounce from the camera side so backlit canopies keep their colour. */}
      <directionalLight ref={fill} position={[10, 12, 40]} color="#E8C08A" />
    </>
  )
}

function Ground() {
  return (
    <mesh rotation-x={-Math.PI / 2} receiveShadow>
      <circleGeometry args={[600, 96]} />
      <meshStandardMaterial color="#4A4126" roughness={1} />
    </mesh>
  )
}

function Tree({ t, order }: { t: Placed; order: number }) {
  const { scene } = useGLTF(MODELS[t.model])
  const { root, size, crown, center } = useMemo(() => {
    const root = scene.clone(true)
    const box = new THREE.Box3().setFromObject(root)
    const s = t.height / (box.max.y - box.min.y)
    root.scale.setScalar(s)
    root.position.set(-((box.min.x + box.max.x) / 2) * s, -box.min.y * s, -((box.min.z + box.max.z) / 2) * s)
    root.traverse((o) => {
      const m = o as THREE.Mesh
      if (m.isMesh) {
        m.castShadow = m.receiveShadow = true
        m.raycast = () => {} // hover uses the light proxy box below, not 150k triangles
      }
    })
    const size = box.getSize(new THREE.Vector3()).multiplyScalar(s)
    return { root, size, crown: new THREE.Vector3(0, size.y * 0.96, 0), center: new THREE.Vector3(0, size.y * 0.62, 0) }
  }, [scene, t.height])

  const id = t.coin.id

  const group = useRef<THREE.Group>(null)
  const born = useRef(performance.now())
  useFrame(() => {
    if (!group.current) return
    // Trees rise gently out of the ground in market-cap order.
    const k = reduced() ? 1 : THREE.MathUtils.clamp((performance.now() - born.current - order * 90) / 1400, 0, 1)
    group.current.scale.setScalar(0.001 + (1 - Math.pow(1 - k, 3)) * 0.999)
  })

  const hover = useForest((s) => s.hover)
  const select = useForest((s) => s.select)
  const tagged = useTagged(t)

  return (
    <group position={[t.x, 0, t.z]}>
      <group ref={group} rotation-y={t.yaw}>
        <primitive object={root} />
      </group>
      <mesh
        position={center}
        visible={false}
        onPointerOver={(e) => { e.stopPropagation(); hover(id); document.body.style.cursor = 'pointer' }}
        onPointerOut={() => { if (useForest.getState().hoveredId === id) hover(null); document.body.style.cursor = '' }}
        onClick={(e) => { e.stopPropagation(); select(useForest.getState().selectedId === id ? null : id) }}
      >
        <boxGeometry args={[size.x * 0.8, size.y * 0.75, size.z * 0.8]} />
      </mesh>
      {tagged && (
        <Html position={crown} zIndexRange={[20, 10]} style={{ pointerEvents: 'none' }}>
          <PriceTag coin={t.coin} />
        </Html>
      )}
    </group>
  )
}

/** Signature trees always wear a tag on desktop; the others show theirs while hovered or picked. While walking, only the tree walked to keeps its tag. */
function useTagged(t: Placed) {
  const active = useForest((s) => s.hoveredId === t.coin.id || s.selectedId === t.coin.id)
  const walkId = useForest((s) => s.walkId)
  const narrow = useThree((s) => s.size.width < 720)
  if (walkId) return walkId === t.coin.id
  if (narrow) return t.coin.id === 'bitcoin' || active
  return t.signature || active
}

const HOME = { pos: new THREE.Vector3(-4, 2.2, 52), look: new THREE.Vector3(-3.5, 6.8, -2) }
const HOME_NARROW_LOOK = new THREE.Vector3(4.5, 14, -2)

/** Low cinematic camera: drag to swing round the clearing, eases toward a hovered tree, walks up to a picked one. */
function Rig({ trees }: { trees: Placed[] }) {
  const { camera, gl, size } = useThree()
  const yaw = useRef(0)
  const pitch = useRef(0)
  const look = useRef(HOME.look.clone())
  const born = useRef(performance.now())
  const dragging = useRef<{ x: number; y: number; moved: boolean } | null>(null)

  useEffect(() => {
    const el = gl.domElement
    const down = (e: PointerEvent) => { dragging.current = { x: e.clientX, y: e.clientY, moved: false } }
    const move = (e: PointerEvent) => {
      const d = dragging.current
      if (!d) return
      const dx = e.clientX - d.x, dy = e.clientY - d.y
      if (!d.moved && Math.hypot(dx, dy) < 4) return
      d.moved = true
      useForest.getState().setDragged()
      yaw.current = THREE.MathUtils.clamp(yaw.current - dx * 0.0022, -0.55, 0.55)
      pitch.current = THREE.MathUtils.clamp(pitch.current + dy * 0.0012, -0.05, 0.12)
      d.x = e.clientX
      d.y = e.clientY
    }
    const up = () => { dragging.current = null }
    el.addEventListener('pointerdown', down)
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
    el.style.touchAction = 'pan-y'
    return () => {
      el.removeEventListener('pointerdown', down)
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
    }
  }, [gl])

  const pos = useMemo(() => new THREE.Vector3(), [])
  const want = useMemo(() => new THREE.Vector3(), [])
  const wantLook = useMemo(() => new THREE.Vector3(), [])

  useFrame((_, dt) => {
    const st = useForest.getState()
    const cut = reduced()
    const narrow = size.width < 720
    // Orbit the home view around the look point.
    // Phones centre on the oak and look a little higher so its crown sits below the copy.
    const lookAt = narrow ? HOME_NARROW_LOOK : HOME.look
    const home = HOME.pos.clone().sub(HOME.look)
    if (narrow) home.multiplyScalar(1.35)
    home.applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw.current)
    home.y += pitch.current * 30
    // Scene in: camera settles 2% forward.
    const k = cut ? 1 : Math.min(1, (performance.now() - born.current) / 1600)
    home.multiplyScalar(1.02 - 0.02 * (1 - Math.pow(1 - k, 3)))
    want.copy(lookAt).add(home)
    wantLook.copy(lookAt)

    const walkTree = st.walkId ? trees.find((t) => t.coin.id === st.walkId) : null
    const hoverId = st.hoveredId ?? st.selectedId
    const hoverTree = hoverId ? trees.find((t) => t.coin.id === hoverId) : null
    let rate = 1 / 0.9
    if (walkTree) {
      // Stand far enough back that the crown and its tag stay in frame.
      const tp = new THREE.Vector3(walkTree.x, walkTree.height * 0.74, walkTree.z)
      const dir = want.clone().sub(tp).setY(0).normalize()
      const dist = walkTree.height * 2.7 + 6
      want.copy(tp).addScaledVector(dir, dist).setY(Math.max(1.8, walkTree.height * 0.3))
      wantLook.copy(tp)
      // On wide screens, keep the tree right of the copy column by aiming left of it.
      if (!narrow) {
        const right = new THREE.Vector3(dir.z, 0, -dir.x)
        const halfW = dist * Math.tan(THREE.MathUtils.degToRad(15)) * (size.width / size.height)
        wantLook.addScaledVector(right, -halfW * 0.38)
        want.addScaledVector(right, -halfW * 0.38)
      }
      rate = 1 / 0.8
    } else if (hoverTree) {
      // Dolly 6% toward the tree and turn a quarter of the way to look at it.
      const tp = new THREE.Vector3(hoverTree.x, hoverTree.height * 0.55, hoverTree.z)
      want.lerp(tp, 0.06)
      wantLook.lerp(tp, 0.25)
      rate = 1 / 0.6
    } else rate = 1 / 0.8
    const a = cut ? 1 : 1 - Math.exp(-dt * rate)
    pos.copy(camera.position).lerp(want, a)
    camera.position.copy(pos)
    look.current.lerp(wantLook, a)
    camera.lookAt(look.current)
  })
  return null
}

Object.values(MODELS).forEach((u) => useGLTF.preload(u))
