import { useEffect, useRef, useState } from 'react'
import { useForest } from '../data/store'

/** Semi-ellipse the sun travels on: 720×80 on desktop, 310×52 on phones. */
function geometry(narrow: boolean) {
  return narrow ? { w: 390, rx: 155, ry: 52, base: 72, h: 90 } : { w: 1440, rx: 360, ry: 80, base: 108, h: 140 }
}

function phaseOf(h: number) {
  return h < 5 ? 'night' : h < 8 ? 'dawn' : h < 16 ? 'day' : h < 19.5 ? 'golden hour' : h < 21.5 ? 'dusk' : 'night'
}

function clock(h: number) {
  if (h >= 24) return '24:00'
  const hh = Math.floor(h)
  const mm = Math.round((h - hh) * 60)
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`
}

/** The sun arc: drag the sun across the last 24 hours; sky, light and prices follow. */
export function SunScrubber({ narrow }: { narrow: boolean }) {
  const hour = useForest((s) => s.hour)
  const setHour = useForest((s) => s.setHour)
  const [shown, setShown] = useState(hour)
  const raf = useRef(0)

  // The sun glides to the pointer over ~300ms.
  useEffect(() => {
    let cur = shown
    const step = () => {
      cur += (hour - cur) * 0.12
      if (Math.abs(hour - cur) < 0.005) cur = hour
      setShown(cur)
      if (cur !== hour) raf.current = requestAnimationFrame(step)
    }
    raf.current = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf.current)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hour])

  const g = geometry(narrow)
  const cx = g.w / 2
  const x0 = cx - g.rx
  const x = x0 + (2 * g.rx * shown) / 24
  const k = (x - cx) / g.rx
  const y = g.base - g.ry * Math.sqrt(Math.max(0, 1 - k * k))
  const tick = (t: number, len: number) => {
    const a = Math.PI * (1 - t)
    const px = cx + Math.cos(a) * g.rx, py = g.base - Math.sin(a) * g.ry
    const nx = Math.cos(a) / g.rx, ny = -Math.sin(a) / g.ry
    const n = Math.hypot(nx, ny)
    return { x1: px, y1: py, x2: px + (nx / n) * len, y2: py + (ny / n) * len }
  }

  return (
    <div className="cf-fade sun" style={{ width: g.w, height: g.h, marginLeft: -g.w / 2, animationDelay: '1600ms' }}>
      <svg width={g.w} height={g.h} aria-hidden>
        <path d={`M${x0} ${g.base} A ${g.rx} ${g.ry} 0 0 1 ${cx + g.rx} ${g.base}`} fill="none" stroke="rgba(243,231,207,0.22)" strokeWidth="1" strokeDasharray="2 5" />
        <path d={`M${x0} ${g.base} A ${g.rx} ${g.ry} 0 0 1 ${x.toFixed(1)} ${y.toFixed(1)}`} fill="none" stroke="rgba(232,190,120,0.8)" strokeWidth="1.2" />
        <line x1={x0} y1={g.base - 4} x2={x0} y2={g.base + 4} stroke="rgba(243,231,207,0.5)" />
        <line x1={cx + g.rx} y1={g.base - 4} x2={cx + g.rx} y2={g.base + 4} stroke="rgba(243,231,207,0.5)" />
        {[0.25, 0.5, 0.75].map((t) => <line key={t} {...tick(t, 8)} stroke="rgba(243,231,207,0.35)" />)}
        <circle cx={x} cy={y} r="22" fill="rgba(232,190,120,0.16)" />
        <circle cx={x} cy={y} r="8" fill="#F0C27A" stroke="#F3E7CF" strokeWidth="1.2" />
      </svg>
      {!narrow && (
        <>
          <span className="sun-label" style={{ left: x0 - 30, top: g.base + 4 }}>00:00</span>
          <span className="sun-label" style={{ left: cx - 30, top: 0 }}>NOON</span>
          <span className="sun-label" style={{ left: cx + g.rx - 30, top: g.base + 4 }}>24:00</span>
        </>
      )}
      <span className="sun-now" style={{ left: x - 100, top: y - 44 }}>
        {clock(shown)} <em>{phaseOf(shown)}</em>
      </span>
      <label htmlFor="cf-scrub" className="sr-only">Time of day, last 24 hours</label>
      <input
        id="cf-scrub"
        className="cf-range"
        type="range"
        min={0}
        max={24}
        step={0.25}
        value={hour}
        onChange={(e) => setHour(parseFloat(e.target.value))}
        style={{ left: x0 - 10, top: 20, width: 2 * g.rx + 20, height: g.h - 40 }}
      />
    </div>
  )
}
