import { useEffect } from 'react'
import { useForest } from '../data/store'

function geometry(narrow: boolean) {
  return narrow ? { w: 390, rx: 155, ry: 52, base: 72, h: 90 } : { w: 1440, rx: 360, ry: 80, base: 108, h: 140 }
}

function phaseOf(h: number) {
  return h < 5 ? 'night' : h < 8 ? 'dawn' : h < 16 ? 'day' : h < 19.5 ? 'golden hour' : h < 21.5 ? 'dusk' : 'night'
}

function clock(h: number) {
  const hh = Math.floor(h) % 24
  const mm = Math.floor((h - Math.floor(h)) * 60)
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`
}

/** The sun's path through your day. The grove's sky follows your own clock; it is not a control. */
export function SunClock({ narrow }: { narrow: boolean }) {
  const hour = useForest((s) => s.hour)
  const syncClock = useForest((s) => s.syncClock)
  useEffect(() => {
    const id = setInterval(syncClock, 30_000)
    return () => clearInterval(id)
  }, [syncClock])

  const g = geometry(narrow)
  const cx = g.w / 2
  const x0 = cx - g.rx
  const x = x0 + (2 * g.rx * hour) / 24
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
    <div className="cf-fade sun" style={{ width: g.w, height: g.h, marginLeft: -g.w / 2, animationDelay: '1600ms' }} role="img" aria-label={`Your local time, ${clock(hour)}, ${phaseOf(hour)}`}>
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
        {clock(hour)} <em>{phaseOf(hour)}</em>
      </span>
      <span className="sun-caption" style={{ top: g.base + (narrow ? 8 : 18) }}>YOUR LOCAL TIME</span>
    </div>
  )
}
