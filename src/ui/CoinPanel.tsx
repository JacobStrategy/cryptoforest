import { useEffect, useRef } from 'react'
import { useForest } from '../data/store'
import { formatCap, formatChange, formatPrice } from '../data/market'
import { Glyph } from './Glyph'

const TREE: Record<string, string> = {
  bitcoin: 'The cloud-canopy oak at the heart of the grove',
  ethereum: 'The amethyst crystal tree',
  tether: 'The steady bonsai: a stablecoin barely moves',
}

const W = 312, H = 112

/** Seven days of hourly prices as a line with a soft fill. */
function Chart({ values, up }: { values: number[]; up: boolean }) {
  const lo = Math.min(...values), hi = Math.max(...values)
  const span = hi - lo || 1
  const pts = values.map((v, i) => `${((i / (values.length - 1)) * W).toFixed(1)},${(H - 8 - ((v - lo) / span) * (H - 20)).toFixed(1)}`).join(' ')
  const col = up ? '#9BCB86' : '#E0917A'
  return (
    <div className="panel-chart">
      <svg width="100%" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" aria-hidden>
        <polyline points={`0,${H} ${pts} ${W},${H}`} fill={up ? 'rgba(155,203,134,0.12)' : 'rgba(224,145,122,0.12)'} />
        <polyline points={pts} fill="none" stroke={col} strokeWidth="1.5" strokeLinejoin="round" vectorEffect="non-scaling-stroke" pathLength={1} className="spark-line" />
      </svg>
      <div className="panel-axis"><span>7 days ago</span><span>now</span></div>
      <div className="panel-range"><span>High {formatPrice(hi)}</span><span>Low {formatPrice(lo)}</span></div>
    </div>
  )
}

/** Opens when a tree is clicked: the coin's mark, live price, a week of history, and a way back. */
export function CoinPanel() {
  const coins = useForest((s) => s.coins)
  const focusId = useForest((s) => s.focusId)
  const focus = useForest((s) => s.focus)
  const close = useRef<HTMLButtonElement>(null)
  const i = coins.findIndex((c) => c.id === focusId)
  const c = i >= 0 ? coins[i] : null

  useEffect(() => { if (c) close.current?.focus({ preventScroll: true }) }, [c?.id]) // eslint-disable-line react-hooks/exhaustive-deps
  if (!c) return null

  const up = c.change24h >= 0
  const hop = (d: number) => focus(coins[(i + d + coins.length) % coins.length].id)
  return (
    <aside key={c.id} className="panel" role="dialog" aria-label={`${c.name} details`}>
      <div className="panel-top">
        <span className="panel-rank">#{c.rank} BY MARKET CAP</span>
        <button ref={close} type="button" className="panel-x" aria-label="Back to the grove" onClick={() => focus(null)}>
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" aria-hidden><path d="M3.5 3.5l9 9M12.5 3.5l-9 9" /></svg>
        </button>
      </div>
      <div className="panel-id">
        <Glyph id={c.id} symbol={c.symbol} size={44} />
        <div>
          <h2>{c.name}</h2>
          <span className="panel-sym">{c.symbol}</span>
        </div>
      </div>
      <div className="panel-price">
        <span key={c.price}>{formatPrice(c.price)}</span>
        <span className={`panel-chg ${up ? 'up' : 'down'}`}>{formatChange(c.change24h)} <small>24h</small></span>
      </div>
      <Chart values={c.sparkline} up={c.change7d >= 0} />
      <dl className="panel-stats">
        <div><dt>Market cap</dt><dd>{formatCap(c.marketCap)}</dd></div>
        <div><dt>7 days</dt><dd className={c.change7d >= 0 ? 'up' : 'down'}>{formatChange(c.change7d)}</dd></div>
      </dl>
      <p className="panel-tree">{TREE[c.id] ?? 'Its height in the grove follows its market cap.'}</p>
      <div className="panel-nav">
        <button type="button" onClick={() => hop(-1)} aria-label="Previous tree">←</button>
        <button type="button" className="panel-back" onClick={() => focus(null)}>Back to the grove</button>
        <button type="button" onClick={() => hop(1)} aria-label="Next tree">→</button>
      </div>
    </aside>
  )
}
