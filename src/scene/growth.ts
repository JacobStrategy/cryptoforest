import * as THREE from 'three'
import { rng, type SpeciesKind } from './species'

export type Mat = 'bark' | 'leaf' | 'leaf2' | 'glow' | 'crystal'

export type Part = {
  geo: THREE.BufferGeometry
  mat: Mat
  pos: THREE.Vector3
  quat: THREE.Quaternion
  scl: THREE.Vector3
  /** Foliage swells or thins with the coin's health. */
  foliage?: boolean
}

export type Blueprint = { parts: Part[]; height: number; canopy: THREE.Vector3; spread: number }

const UP = new THREE.Vector3(0, 1, 0)
const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)
const one = () => v(1, 1, 1)
const noRot = () => new THREE.Quaternion()

/** A tapered limb from a to b. */
function limb(a: THREE.Vector3, b: THREE.Vector3, r0: number, r1: number, mat: Mat = 'bark', seg = 7): Part {
  const dir = b.clone().sub(a)
  const len = dir.length()
  const geo = new THREE.CylinderGeometry(r1, r0, len, seg, 1)
  return {
    geo,
    mat,
    pos: a.clone().add(b).multiplyScalar(0.5),
    quat: new THREE.Quaternion().setFromUnitVectors(UP, dir.normalize()),
    scl: one(),
  }
}

function blob(p: THREE.Vector3, r: number, mat: Mat = 'leaf', squash = 0.85, detail = 1, R = Math.random): Part {
  return {
    geo: new THREE.IcosahedronGeometry(r, detail),
    mat,
    pos: p,
    quat: new THREE.Quaternion().setFromEuler(new THREE.Euler(R() * 3, R() * 3, R() * 3)),
    scl: v(1, squash, 1),
    foliage: true,
  }
}

function vein(points: THREE.Vector3[], r: number): Part {
  const curve = new THREE.CatmullRomCurve3(points)
  return { geo: new THREE.TubeGeometry(curve, 40, r, 5, false), mat: 'glow', pos: v(0, 0, 0), quat: noRot(), scl: one() }
}

const around = (R: () => number, radius: number, y: number, jitterY = 0) => {
  const a = R() * Math.PI * 2
  const d = Math.sqrt(R()) * radius
  return v(Math.cos(a) * d, y + (R() - 0.5) * jitterY, Math.sin(a) * d)
}

function oak(R: () => number): Blueprint {
  const parts: Part[] = []
  parts.push(limb(v(0, 0, 0), v(0, 2.1, 0), 0.62, 0.36, 'bark', 9))
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + R() * 0.6
    parts.push(limb(v(Math.cos(a) * 0.4, 0.05, Math.sin(a) * 0.4), v(Math.cos(a) * 1.0, -0.05, Math.sin(a) * 1.0), 0.22, 0.05))
  }
  const ends: THREE.Vector3[] = []
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + R() * 0.5
    const end = v(Math.cos(a) * (1.3 + R() * 0.5), 2.9 + R() * 0.6, Math.sin(a) * (1.3 + R() * 0.5))
    ends.push(end)
    parts.push(limb(v(0, 1.7 + R() * 0.3, 0), end, 0.2, 0.07))
  }
  for (let i = 0; i < 24; i++) {
    const c = i < ends.length ? ends[i].clone().add(v(0, 0.3, 0)) : around(R, 1.9, 3.6, 1.1)
    parts.push(blob(c, 0.5 + R() * 0.45, i % 3 === 0 ? 'leaf2' : 'leaf', 0.8, 1, R))
  }
  for (let k = 0; k < 6; k++) {
    const pts: THREE.Vector3[] = []
    const a0 = (k / 6) * Math.PI * 2 + R()
    for (let j = 0; j <= 10; j++) {
      const y = j * 0.21
      const rad = 0.62 - (0.26 * y) / 2.1 + 0.015
      const a = a0 + j * 0.28 * (k % 2 ? 1 : -1)
      pts.push(v(Math.cos(a) * rad, y, Math.sin(a) * rad))
    }
    parts.push(vein(pts, 0.016))
  }
  return { parts, height: 4.9, canopy: v(0, 3.5, 0), spread: 2.2 }
}

function crystal(R: () => number): Blueprint {
  const parts: Part[] = [limb(v(0, 0, 0), v(0, 2.2, 0), 0.2, 0.1, 'bark', 6)]
  const tips: THREE.Vector3[] = []
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + R() * 0.5
    const tip = v(Math.cos(a) * (0.9 + R() * 0.5), 2.8 + R() * 0.9, Math.sin(a) * (0.9 + R() * 0.5))
    tips.push(tip)
    parts.push(limb(v(0, 1.4 + R() * 0.6, 0), tip, 0.08, 0.03, 'bark', 5))
  }
  tips.push(v(0, 3.9, 0))
  parts.push(limb(v(0, 2.1, 0), v(0, 3.9, 0), 0.1, 0.04, 'bark', 5))
  for (let i = 0; i < 18; i++) {
    const base = tips[i % tips.length]
    const p = base.clone().add(v((R() - 0.5) * 0.9, (R() - 0.3) * 0.8, (R() - 0.5) * 0.9))
    const s = 0.2 + R() * 0.24
    parts.push({
      geo: new THREE.OctahedronGeometry(s, 0),
      mat: 'crystal',
      pos: p,
      quat: new THREE.Quaternion().setFromEuler(new THREE.Euler((R() - 0.5) * 0.6, R() * 3, (R() - 0.5) * 0.6)),
      scl: v(0.8, 1.9, 0.8),
      foliage: true,
    })
  }
  return { parts, height: 4.6, canopy: v(0, 3.2, 0), spread: 1.5 }
}

function bamboo(R: () => number): Blueprint {
  const parts: Part[] = []
  for (let i = 0; i < 8; i++) {
    const base = around(R, 0.75, 0)
    const h = 3.3 + R() * 1.6
    const lean = v((R() - 0.5) * 0.5, 0, (R() - 0.5) * 0.5)
    const top = base.clone().add(v(0, h, 0)).add(lean)
    parts.push(limb(base, top, 0.085, 0.07, 'bark', 7))
    const segs = Math.floor(h / 0.55)
    for (let s = 1; s < segs; s++) {
      const p = base.clone().lerp(top, s / segs)
      parts.push({ geo: new THREE.CylinderGeometry(0.1, 0.1, 0.05, 7), mat: 'leaf2', pos: p, quat: new THREE.Quaternion().setFromUnitVectors(UP, top.clone().sub(base).normalize()), scl: one() })
    }
    for (let l = 0; l < 5; l++) {
      const t = 0.62 + R() * 0.38
      const p = base.clone().lerp(top, t)
      const a = R() * Math.PI * 2
      const dir = v(Math.cos(a), -0.15 - R() * 0.3, Math.sin(a)).normalize()
      parts.push({
        geo: new THREE.ConeGeometry(0.07, 0.7, 3),
        mat: 'leaf',
        pos: p.clone().add(dir.clone().multiplyScalar(0.36)),
        quat: new THREE.Quaternion().setFromUnitVectors(UP, dir),
        scl: v(1.6, 1, 0.35),
        foliage: true,
      })
    }
  }
  return { parts, height: 4.9, canopy: v(0, 3.6, 0), spread: 1.2 }
}

function evergreen(R: () => number): Blueprint {
  const parts: Part[] = [limb(v(0, 0, 0), v(0, 1.0, 0), 0.22, 0.16, 'bark', 7)]
  const tiers = 5
  for (let i = 0; i < tiers; i++) {
    const r = 1.35 - i * 0.24
    const y = 0.95 + i * 0.62
    parts.push({
      geo: new THREE.ConeGeometry(r, 1.05, 8, 1),
      mat: i % 2 ? 'leaf2' : 'leaf',
      pos: v(0, y + 0.5, 0),
      quat: new THREE.Quaternion().setFromEuler(new THREE.Euler(0, R() * 3, 0)),
      scl: one(),
      foliage: true,
    })
  }
  return { parts, height: 4.5, canopy: v(0, 2.4, 0), spread: 1.3 }
}

function blossom(R: () => number): Blueprint {
  const parts: Part[] = [
    limb(v(0, 0, 0), v(0.25, 1.1, 0.1), 0.32, 0.24),
    limb(v(0.25, 1.1, 0.1), v(-0.1, 2.0, 0), 0.24, 0.16),
  ]
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + R()
    parts.push(limb(v(-0.05, 1.7 + R() * 0.3, 0), v(Math.cos(a) * 1.5, 2.5 + R() * 0.5, Math.sin(a) * 1.5), 0.11, 0.04))
  }
  for (let i = 0; i < 26; i++) {
    const p = around(R, 1.8, 2.75, 0.9)
    parts.push(blob(p, 0.32 + R() * 0.32, i % 3 === 0 ? 'leaf2' : 'leaf', 0.8, 0, R))
  }
  return { parts, height: 3.9, canopy: v(0, 2.7, 0), spread: 1.9 }
}

function ginkgo(R: () => number): Blueprint {
  const parts: Part[] = [limb(v(0, 0, 0), v(0, 2.8, 0), 0.28, 0.14, 'bark', 7)]
  for (let i = 0; i < 18; i++) {
    const y = 1.8 + R() * 2.4
    const radius = 1.45 * (1 - (y - 1.8) / 3.0) + 0.25
    const p = around(R, radius, y)
    parts.push(blob(p, 0.38 + R() * 0.3, i % 4 === 0 ? 'leaf2' : 'leaf', 0.55, 0, R))
  }
  return { parts, height: 4.6, canopy: v(0, 2.9, 0), spread: 1.6 }
}

function maple(R: () => number): Blueprint {
  const parts: Part[] = [limb(v(0, 0, 0), v(0, 1.6, 0), 0.3, 0.2, 'bark', 7)]
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + R()
    parts.push(limb(v(0, 1.4, 0), v(Math.cos(a) * 0.9, 2.3, Math.sin(a) * 0.9), 0.12, 0.05))
  }
  for (let i = 0; i < 11; i++) {
    const p = around(R, 1.2, 2.7, 1.0)
    parts.push({
      geo: new THREE.DodecahedronGeometry(0.55 + R() * 0.35, 0),
      mat: i % 3 === 0 ? 'leaf2' : 'leaf',
      pos: p,
      quat: new THREE.Quaternion().setFromEuler(new THREE.Euler(R() * 3, R() * 3, R() * 3)),
      scl: one(),
      foliage: true,
    })
  }
  return { parts, height: 3.9, canopy: v(0, 2.7, 0), spread: 1.6 }
}

function bonsai(R: () => number): Blueprint {
  const pts = [v(0, 0, 0), v(0.35, 0.7, 0.1), v(-0.25, 1.4, -0.05), v(0.2, 2.0, 0.05)]
  const parts: Part[] = []
  for (let i = 0; i < pts.length - 1; i++) parts.push(limb(pts[i], pts[i + 1], 0.34 - i * 0.07, 0.27 - i * 0.07))
  const pads = [v(1.0, 1.3, 0.2), v(-1.0, 1.9, -0.3), v(0.6, 2.4, -0.5), v(-0.1, 2.75, 0.4)]
  pads.forEach((p, i) => {
    parts.push(limb(pts[Math.min(3, i + 1)], p, 0.09, 0.05))
    for (let k = 0; k < 3; k++) {
      parts.push(blob(p.clone().add(v((R() - 0.5) * 0.7, (R() - 0.5) * 0.1, (R() - 0.5) * 0.7)), 0.5 + R() * 0.2, k ? 'leaf' : 'leaf2', 0.38, 1, R))
    }
  })
  return { parts, height: 3.3, canopy: v(0, 2.1, 0), spread: 1.4 }
}

function willow(R: () => number): Blueprint {
  const parts: Part[] = [limb(v(0, 0, 0), v(0, 2.2, 0), 0.32, 0.2, 'bark', 7)]
  for (let i = 0; i < 6; i++) parts.push(blob(around(R, 0.9, 2.8, 0.4), 0.7 + R() * 0.3, 'leaf', 0.6, 1, R))
  for (let i = 0; i < 34; i++) {
    const a = (i / 34) * Math.PI * 2 + R() * 0.2
    const r = 1.15 + R() * 0.5
    const top = v(Math.cos(a) * r, 2.9 + R() * 0.3, Math.sin(a) * r)
    const len = 1.3 + R() * 1.1
    const bottom = top.clone().add(v(Math.cos(a) * 0.25, -len, Math.sin(a) * 0.25))
    const part = limb(top, bottom, 0.045, 0.02, 'leaf2', 4)
    part.foliage = true
    parts.push(part)
  }
  return { parts, height: 3.9, canopy: v(0, 2.6, 0), spread: 1.7 }
}

function birch(R: () => number): Blueprint {
  const parts: Part[] = [limb(v(0, 0, 0), v(0, 3.2, 0), 0.16, 0.08, 'bark', 6)]
  for (let i = 0; i < 9; i++) parts.push(blob(around(R, 0.75, 3.0, 1.6), 0.38 + R() * 0.2, i % 3 ? 'leaf' : 'leaf2', 1.2, 0, R))
  return { parts, height: 4.3, canopy: v(0, 3.0, 0), spread: 0.9 }
}

const BUILDERS: Record<SpeciesKind, (R: () => number) => Blueprint> = {
  oak, crystal, bamboo, evergreen, blossom, ginkgo, maple, bonsai, willow, birch,
}

export function grow(kind: SpeciesKind, seed: string): Blueprint {
  return BUILDERS[kind](rng(seed))
}
