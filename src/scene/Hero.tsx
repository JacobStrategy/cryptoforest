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
      onPointerMissed={() => useForest.getState().hover(null)}
    >
      <Scene />
    </Canvas>
  )
}

/** Shared grade so sky, fog and lights move together through the day. */
const grade = makeSky()

function Scene() {
  const coins = useForest((s) => s.coins)
  const trees = useMemo(() => placeTrees(coins), [coins])
  return (
    <>
      <Atmosphere />
      <Ground />
      <Fireflies />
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
  const fog = useMemo(() => new THREE.FogExp2('#C8964F', 0.016), [])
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

/** Dark ground with a soft, mossy clearing where the grove stands. */
function Ground() {
  const clearing = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = c.height = 256
    const g = c.getContext('2d')!
    const r = g.createRadialGradient(128, 128, 0, 128, 128, 128)
    r.addColorStop(0, 'rgba(116,128,62,1)')
    r.addColorStop(0.55, 'rgba(98,104,52,0.85)')
    r.addColorStop(1, 'rgba(74,65,38,0)')
    g.fillStyle = r
    g.fillRect(0, 0, 256, 256)
    for (let i = 0; i < 2600; i++) {
      const a = Math.random() * Math.PI * 2, d = Math.sqrt(Math.random()) * 118
      g.fillStyle = `rgba(${150 + Math.random() * 60},${150 + Math.random() * 50},${70 + Math.random() * 30},${0.08 + Math.random() * 0.1})`
      g.fillRect(128 + Math.cos(a) * d, 128 + Math.sin(a) * d, 1.5, 1.5)
    }
    const t = new THREE.CanvasTexture(c)
    t.colorSpace = THREE.SRGBColorSpace
    return t
  }, [])
  return (
    <>
      <mesh rotation-x={-Math.PI / 2} receiveShadow>
        <circleGeometry args={[600, 96]} />
        <meshStandardMaterial color="#3B3420" roughness={1} />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position={[1, 0.01, -3]} receiveShadow>
        <circleGeometry args={[15, 64]} />
        <meshStandardMaterial map={clearing} transparent depthWrite={false} roughness={1} />
      </mesh>
    </>
  )
}

/** A few warm motes drifting through the grove; they glow brighter as the light goes. */
function Fireflies({ count = 70 }: { count?: number }) {
  const pts = useRef<THREE.Points>(null)
  const mat = useRef<THREE.PointsMaterial>(null)
  const seeds = useMemo(() => Array.from({ length: count }, () => [Math.random() * 18 - 8, Math.random() * 4 + 0.4, Math.random() * 16 - 12, Math.random() * 6.28] as const), [count])
  const geo = useMemo(() => {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(count * 3), 3))
    return g
  }, [count])
  const sprite = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = c.height = 32
    const g = c.getContext('2d')!
    const r = g.createRadialGradient(16, 16, 0, 16, 16, 16)
    r.addColorStop(0, 'rgba(255,236,180,1)')
    r.addColorStop(0.3, 'rgba(240,194,122,0.6)')
    r.addColorStop(1, 'rgba(240,194,122,0)')
    g.fillStyle = r
    g.fillRect(0, 0, 32, 32)
    return new THREE.CanvasTexture(c)
  }, [])
  useFrame(({ clock }) => {
    const t = clock.elapsedTime * (reduced() ? 0 : 1)
    const a = geo.attributes.position as THREE.BufferAttribute
    seeds.forEach(([x, y, z, p], i) => a.setXYZ(i, x + Math.sin(t * 0.21 + p) * 0.8, y + Math.sin(t * 0.37 + p * 2) * 0.35, z + Math.cos(t * 0.17 + p) * 0.8))
    a.needsUpdate = true
    if (mat.current) {
      const dark = 1 - THREE.MathUtils.smoothstep(grade.sunI, 0.3, 3.2)
      mat.current.opacity = 0.35 + dark * 0.6
      mat.current.size = 0.16 + dark * 0.08
    }
  })
  return (
    <points ref={pts} geometry={geo}>
      <pointsMaterial ref={mat} map={sprite} transparent depthWrite={false} blending={THREE.AdditiveBlending} color="#F0C27A" sizeAttenuation fog={false} />
    </points>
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
  const focus = useForest((s) => s.focus)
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
        onClick={(e) => { e.stopPropagation(); focus(id) }}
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

/** Signature trees wear a tag (only Bitcoin on phones); others show theirs while hovered. All hide while a tree is open. */
function useTagged(t: Placed) {
  const hot = useForest((s) => s.hoveredId === t.coin.id)
  const focused = useForest((s) => s.focusId !== null)
  const narrow = useThree((s) => s.size.width < 720)
  if (focused) return false
  if (narrow) return t.coin.id === 'bitcoin' || hot
  return t.signature || hot
}

const HOME = { pos: new THREE.Vector3(-6.5, 2.4, 29), look: new THREE.Vector3(-4.8, 3.3, -1) }
const HOME_NARROW_LOOK = new THREE.Vector3(1.4, 7.4, -1)

/**
 * Direction (in the ground plane) to view a tree from without another tree in the way:
 * tries angles fanning out from straight ahead and keeps the first clear line of sight.
 */
function clearView(tree: Placed, trees: Placed[], dist: number) {
  let best = new THREE.Vector3(0, 0, 1), bestScore = Infinity
  const dir = new THREE.Vector3()
  for (const deg of [0, 12, -12, 24, -24, 36, -36, 48, -48, 60, -60, 72, -72]) {
    const a = THREE.MathUtils.degToRad(deg)
    dir.set(Math.sin(a), 0, Math.cos(a))
    // How far other trees push into the line of sight; a small bias keeps the view frontal.
    let score = Math.abs(deg) * 0.004
    for (const o of trees) {
      if (o === tree) continue
      const ox = o.x - tree.x, oz = o.z - tree.z
      const along = ox * dir.x + oz * dir.z
      if (along < 0 || along > dist) continue
      const off = Math.abs(ox * dir.z - oz * dir.x)
      score += Math.max(0, o.height * 0.6 + tree.height * 0.3 - off) * o.height
    }
    if (score < bestScore) { bestScore = score; best = dir.clone() }
  }
  return best
}

/** Low camera on the grove: drag to swing round it, eases toward a hovered tree, glides in close to a clicked one. */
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

    const focusTree = st.focusId ? trees.find((t) => t.coin.id === st.focusId) : null
    const hoverTree = st.hoveredId ? trees.find((t) => t.coin.id === st.hoveredId) : null
    let rate = 1 / 0.9
    if (focusTree) {
      // Close-up: the whole tree fills most of the frame, beside the panel.
      const tp = new THREE.Vector3(focusTree.x, focusTree.height * 0.5, focusTree.z)
      const dist = focusTree.height * (narrow ? 2.6 : 2.5) + 3
      const dir = clearView(focusTree, trees, dist)
      want.copy(tp).addScaledVector(dir, dist).setY(Math.max(1.2, focusTree.height * 0.42))
      wantLook.copy(tp)
      const right = new THREE.Vector3(dir.z, 0, -dir.x)
      if (narrow) {
        // Tree in the top half, panel sheet below.
        wantLook.y -= focusTree.height * 0.42
      } else {
        // Tree left of centre, panel on the right.
        const halfW = dist * Math.tan(THREE.MathUtils.degToRad(15)) * (size.width / size.height)
        wantLook.addScaledVector(right, halfW * 0.28)
      }
      rate = 1 / 0.7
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
