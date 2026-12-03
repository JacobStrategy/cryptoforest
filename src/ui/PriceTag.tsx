import { useForest, coinView } from '../data/store'
import { formatCap, formatChange, formatPrice, type Coin } from '../data/market'

/** Coin colour for the glyph ring; gold for Bitcoin, amethyst for Ether, leaf for the rest. */
const ACCENT: Record<string, [string, string, string]> = {
  bitcoin: ['₿', '#E8BE78', 'rgba(232,190,120,0.55)'],
  ethereum: ['', '#C3A8EA', 'rgba(195,168,234,0.55)'],
  tether: ['₮', '#A9D39A', 'rgba(169,211,154,0.5)'],
}
const SIGNATURE_DELAY: Record<string, number> = { bitcoin: 1100, ethereum: 1250, tether: 1400 }

/** Sparkline points in the 196×40 box. */
function sparkPoints(v: number[]) {
  const lo = Math.min(...v), hi = Math.max(...v)
  const span = hi - lo || 1
  return v.map((p, i) => [Math.round((i * 196) / (v.length - 1) * 10) / 10, Math.round((35 - ((p - lo) / span) * 30) * 10) / 10])
}

/**
 * The tag hangs above a tree's crown: anchor dot on the canopy, a gold leader line,
 * then glass with the live price. Hover opens a 24h sparkline; a click selects it.
 */
export function PriceTag({ coin }: { coin: Coin }) {
  const hour = useForest((s) => s.hour)
  const scrubbed = useForest((s) => s.scrubbed)
  const tick = useForest((s) => s.tick)
  const open = useForest((s) => s.hoveredId === coin.id || s.selectedId === coin.id)
  const selected = useForest((s) => s.selectedId === coin.id)
  const { hover, select, walk } = useForest.getState()

  const v = coinView(coin, hour, scrubbed)
  const up = v.change24h >= 0
  const chgColor = up ? '#9BCB86' : '#E0917A'
  const [glyph, accent, ring] = ACCENT[coin.id] ?? [coin.symbol.slice(0, 1), '#E8BE78', 'rgba(232,190,120,0.55)']
  const lineH = coin.id === 'ethereum' ? 38 : 44
  const delay = SIGNATURE_DELAY[coin.id] ?? 0
  const pts = sparkPoints(v.spark)
  const line = pts.map((p) => p.join(',')).join(' ')
  const ticker = coin.symbol
  const label = `${ticker} ${formatPrice(v.price)}, ${formatChange(v.change24h)} in 24 hours`

  return (
    <div className="tag-anchor" style={{ ['--d' as string]: `${delay}ms` }}>
      <div className="cf-lead tag-lead" style={{ top: -lineH, height: lineH, animationDelay: `${Math.max(0, delay - 250)}ms` }} />
      <div className="cf-fade tag-dot" style={{ animationDelay: `${Math.max(0, delay - 250)}ms` }}>
        {selected && <span className="cf-pulse tag-pulse" />}
        <span className="tag-dot-core" />
      </div>
      <div className="tag-hang" style={{ bottom: lineH }}>
        <button
          type="button"
          className={`cf-tag cf-rise tag${open ? ' open' : ''}${selected ? ' selected' : ''}`}
          aria-pressed={selected}
          aria-label={label}
          style={{ animationDelay: `${delay}ms` }}
          onPointerEnter={() => hover(coin.id)}
          onPointerLeave={() => hover(null)}
          onFocus={() => hover(coin.id)}
          onBlur={() => hover(null)}
          onClick={() => select(useForest.getState().selectedId === coin.id ? null : coin.id)}
        >
          <span key={tick} className={`tag-tint ${up ? 'up' : 'down'}`} />
          <span className="tag-row">
            <span className="tag-glyph" style={{ borderColor: ring, color: accent }}>
              {coin.id === 'ethereum' ? (
                <svg width="12" height="18" viewBox="0 0 12 18" aria-hidden>
                  <path d="M6 0 12 9.2 6 12.6 0 9.2Z" fill="currentColor" opacity="0.95" />
                  <path d="M6 13.8 12 10.4 6 18 0 10.4Z" fill="currentColor" opacity="0.6" />
                </svg>
              ) : (
                <span>{glyph}</span>
              )}
            </span>
            <span className="tag-text">
              <span className="tag-head">
                <span className="tag-ticker">{ticker}</span>
                <span className="tag-chg" style={{ color: chgColor }}>{formatChange(v.change24h)}</span>
              </span>
              <span key={formatPrice(v.price)} className="tag-price">{formatPrice(v.price)}</span>
            </span>
          </span>
          {open && (
            <span className="tag-more">
              <span className="tag-micro"><span>24H</span><span>{coin.name.toUpperCase()}</span></span>
              <svg width="196" height="40" viewBox="0 0 196 40" aria-hidden className="tag-spark">
                <polyline points={`0,40 ${line} 196,40`} fill={up ? 'rgba(155,203,134,0.12)' : 'rgba(224,145,122,0.12)'} stroke="none" />
                <polyline points={line} fill="none" stroke={chgColor} strokeWidth="1.4" strokeLinejoin="round" strokeLinecap="round" pathLength={1} className="spark-line" />
                <circle cx="196" cy={pts[pts.length - 1][1]} r="2.6" fill={chgColor} />
              </svg>
              <span className="tag-cap"><span>Market cap</span><span>{formatCap(v.marketCap)}</span></span>
              {selected && (
                <span
                  className="tag-walk"
                  role="link"
                  tabIndex={0}
                  onClick={(e) => { e.stopPropagation(); walk(coin.id) }}
                  onKeyDown={(e) => { if (e.key === 'Enter') { e.stopPropagation(); walk(coin.id) } }}
                >
                  <span>Walk to this tree</span><span aria-hidden>→</span>
                </span>
              )}
            </span>
          )}
        </button>
      </div>
    </div>
  )
}
