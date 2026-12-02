import { useEffect, useRef } from 'react'
import { useForest } from '../data/store'

const W = 360
const H = 74
const PAD = 14

/** Point on the arc for t in [0, 1]. */
function arcPoint(t: number) {
  const a = Math.PI * (1 - t)
  const rx = (W - PAD * 2) / 2
  const ry = H - 22
  return { x: W / 2 + Math.cos(a) * rx, y: H - 8 - Math.sin(a) * ry }
}

function labelFor(t: number) {
  if (t >= 0.999) return 'Now'
  const hours = Math.round((1 - t) * 168)
  if (hours < 24) return `${hours} h ago`
  const days = Math.floor(hours / 24)
  const rest = hours % 24
  return rest ? `${days} d ${rest} h ago` : `${days} days ago`
}

/**
 * The sun crosses the last seven days. Drag it back to see how the forest
 * stood earlier in the week; press play to watch the week grow back to now.
 */
export function SunArc() {
  const time = useForest((s) => s.time)
  const playing = useForest((s) => s.playing)
  const setTime = useForest((s) => s.setTime)
  const setPlaying = useForest((s) => s.setPlaying)
  const svg = useRef<SVGSVGElement>(null)
  const dragging = useRef(false)

  useEffect(() => {
    if (!playing) return
    let raf = 0
    let last = performance.now()
    const tick = (now: number) => {
      const dt = (now - last) / 1000
      last = now
      const t = useForest.getState().time + dt / 9
      if (t >= 1) {
        setTime(1)
        setPlaying(false)
        return
      }
      setTime(t)
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [playing, setTime, setPlaying])

  const fromPointer = (clientX: number) => {
    const r = svg.current!.getBoundingClientRect()
    const x = ((clientX - r.left) / r.width) * W
    const rx = (W - PAD * 2) / 2
    const c = Math.max(-1, Math.min(1, (x - W / 2) / rx))
    setTime(1 - Math.acos(c) / Math.PI)
  }

  const p = arcPoint(time)
  const steps = Array.from({ length: 8 }, (_, i) => arcPoint(i / 7))
  const path = `M ${arcPoint(0).x} ${arcPoint(0).y} A ${(W - PAD * 2) / 2} ${H - 22} 0 0 1 ${arcPoint(1).x} ${arcPoint(1).y}`

  return (
    <div className="sun">
      <svg
        ref={svg}
        viewBox={`0 0 ${W} ${H}`}
        className="sun-arc"
        role="slider"
        aria-label="Time of week"
        aria-valuemin={0}
        aria-valuemax={168}
        aria-valuenow={Math.round(time * 168)}
        aria-valuetext={labelFor(time)}
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'ArrowLeft') setTime(time - 1 / 168 * 6)
          if (e.key === 'ArrowRight') setTime(time + 1 / 168 * 6)
          if (e.key === 'Home') setTime(0)
          if (e.key === 'End') setTime(1)
        }}
        onPointerDown={(e) => {
          dragging.current = true
          setPlaying(false)
          ;(e.target as Element).setPointerCapture?.(e.pointerId)
          fromPointer(e.clientX)
        }}
        onPointerMove={(e) => dragging.current && fromPointer(e.clientX)}
        onPointerUp={() => (dragging.current = false)}
      >
        <defs>
          <radialGradient id="sunGlow">
            <stop offset="0" stopColor="#FFE3A6" stopOpacity="0.95" />
            <stop offset="0.35" stopColor="#D8BA76" stopOpacity="0.45" />
            <stop offset="1" stopColor="#D8BA76" stopOpacity="0" />
          </radialGradient>
        </defs>
        <path d={path} className="sun-track" />
        <path d={path} className="sun-past" style={{ strokeDasharray: `${time * 100} 100` }} pathLength={100} />
        {steps.map((s, i) => (
          <circle key={i} cx={s.x} cy={s.y} r={1.6} className="sun-tick" />
        ))}
        <circle cx={p.x} cy={p.y} r={22} fill="url(#sunGlow)" />
        <circle cx={p.x} cy={p.y} r={6.5} className="sun-disc" />
      </svg>
      <div className="sun-row">
        <span className="sun-end">7 days ago</span>
        <button className="sun-play" onClick={() => setPlaying(!playing)} aria-label={playing ? 'Pause the week' : 'Replay the week'}>
          {playing ? (
            <svg viewBox="0 0 12 12" width="10" height="10"><rect x="2" y="1.5" width="2.6" height="9" rx="1" /><rect x="7.4" y="1.5" width="2.6" height="9" rx="1" /></svg>
          ) : (
            <svg viewBox="0 0 12 12" width="10" height="10"><path d="M3 1.6v8.8L10.4 6z" /></svg>
          )}
          <span>{playing ? 'Pause' : 'Replay the week'}</span>
        </button>
        <span className="sun-now">{labelFor(time)}</span>
      </div>
    </div>
  )
}
