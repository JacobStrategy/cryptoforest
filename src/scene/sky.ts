import * as THREE from 'three'

/** One look of the sky and light at a clock hour. Colours from the design spec at golden hour. */
type Grade = {
  h: number
  top: string; mid: string; horizon: string; fog: string
  sun: string; sunI: number; hemiI: number; fillI: number; exposure: number
}

const KEYS: Grade[] = [
  { h: 0, top: '#05090A', mid: '#0B1414', horizon: '#1C2A30', fog: '#18242A', sun: '#9FB4D8', sunI: 0.25, hemiI: 0.35, fillI: 0.15, exposure: 0.9 },
  { h: 5, top: '#06090B', mid: '#0E1717', horizon: '#26303A', fog: '#202A30', sun: '#9FB4D8', sunI: 0.25, hemiI: 0.4, fillI: 0.15, exposure: 0.9 },
  { h: 6.75, top: '#16211A', mid: '#3A4A4C', horizon: '#E7A88A', fog: '#B98A78', sun: '#F4B48E', sunI: 2.2, hemiI: 0.8, fillI: 0.5, exposure: 1.0 },
  { h: 10, top: '#2E4A5A', mid: '#5F7E86', horizon: '#C9D6C8', fog: '#A9B7A8', sun: '#FFF1D8', sunI: 3.4, hemiI: 1.2, fillI: 0.6, exposure: 1.0 },
  { h: 15, top: '#2C4554', mid: '#5E7A7C', horizon: '#D9CFA8', fog: '#B5AB86', sun: '#FFE6BE', sunI: 3.2, hemiI: 1.1, fillI: 0.6, exposure: 1.0 },
  { h: 17.75, top: '#0E1612', mid: '#2A3424', horizon: '#EDBD6B', fog: '#C8964F', sun: '#F0C27A', sunI: 3.0, hemiI: 1.1, fillI: 1.15, exposure: 1.1 },
  { h: 19.5, top: '#0A100D', mid: '#2A2A22', horizon: '#C9714A', fog: '#7C5236', sun: '#E89060', sunI: 1.2, hemiI: 0.6, fillI: 0.4, exposure: 1.0 },
  { h: 21.5, top: '#05090A', mid: '#0E1515', horizon: '#2A2D34', fog: '#1E2428', sun: '#9FB4D8', sunI: 0.3, hemiI: 0.4, fillI: 0.18, exposure: 0.9 },
  { h: 24, top: '#05090A', mid: '#0B1414', horizon: '#1C2A30', fog: '#18242A', sun: '#9FB4D8', sunI: 0.25, hemiI: 0.35, fillI: 0.15, exposure: 0.9 },
]

const C = (hex: string) => new THREE.Color(hex)
const PRE = KEYS.map((k) => ({ ...k, c: { top: C(k.top), mid: C(k.mid), horizon: C(k.horizon), fog: C(k.fog), sun: C(k.sun) } }))

export type SkyState = {
  top: THREE.Color; mid: THREE.Color; horizon: THREE.Color; fog: THREE.Color; sun: THREE.Color
  sunI: number; hemiI: number; fillI: number; exposure: number
  /** Unit vector toward the sun (or the moon at night). */
  dir: THREE.Vector3
}

export function makeSky(): SkyState {
  return { top: C('#000'), mid: C('#000'), horizon: C('#000'), fog: C('#000'), sun: C('#000'), sunI: 0, hemiI: 0, fillI: 0, exposure: 1, dir: new THREE.Vector3() }
}

const SUNRISE = 6, SUNSET = 18.75

/** Fills `out` with the grade for clock hour h. The sun sits behind and left of the oak at golden hour, ~12° up. */
export function skyAt(h: number, out: SkyState): SkyState {
  let i = 0
  while (i < PRE.length - 2 && PRE[i + 1].h <= h) i++
  const a = PRE[i], b = PRE[i + 1]
  const t = THREE.MathUtils.smoothstep(h, a.h, b.h)
  for (const k of ['top', 'mid', 'horizon', 'fog', 'sun'] as const) out[k].copy(a.c[k]).lerp(b.c[k], t)
  out.sunI = a.sunI + (b.sunI - a.sunI) * t
  out.hemiI = a.hemiI + (b.hemiI - a.hemiI) * t
  out.fillI = a.fillI + (b.fillI - a.fillI) * t
  out.exposure = a.exposure + (b.exposure - a.exposure) * t
  const day = (h - SUNRISE) / (SUNSET - SUNRISE)
  if (day > 0 && day < 1) {
    const elev = Math.sin(Math.PI * day) * THREE.MathUtils.degToRad(50)
    const az = Math.PI * (0.1 + 0.75 * day)
    out.dir.set(Math.cos(az) * Math.cos(elev), Math.sin(elev), -Math.sin(az) * Math.cos(elev))
  } else {
    // Moonlight from high on the left so the trees still read at night.
    out.dir.set(-0.4, 0.75, -0.5).normalize()
  }
  return out
}
