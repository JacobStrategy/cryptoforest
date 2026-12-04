import { useForest } from '../data/store'
import { formatChange, formatPrice, type Coin } from '../data/market'
import { Glyph } from './Glyph'

const SIGNATURE_DELAY: Record<string, number> = { bitcoin: 1100, ethereum: 1250, tether: 1400 }

/** A small glass tag above a tree's crown: anchor dot, gold leader line, live price. Click to glide in. */
export function PriceTag({ coin }: { coin: Coin }) {
  const tick = useForest((s) => s.tick)
  const hot = useForest((s) => s.hoveredId === coin.id)
  const { hover, focus } = useForest.getState()
  const up = coin.change24h >= 0
  const delay = SIGNATURE_DELAY[coin.id] ?? 0
  const lineH = 34
  const label = `${coin.symbol} ${formatPrice(coin.price)}, ${formatChange(coin.change24h)} in 24 hours. Open ${coin.name}`

  return (
    <div className="tag-anchor">
      <div className="cf-lead tag-lead" style={{ top: -lineH, height: lineH, animationDelay: `${Math.max(0, delay - 250)}ms` }} />
      <div className="cf-fade tag-dot" style={{ animationDelay: `${Math.max(0, delay - 250)}ms` }}>
        {hot && <span className="cf-pulse tag-pulse" />}
        <span className="tag-dot-core" />
      </div>
      <div className="tag-hang" style={{ bottom: lineH }}>
        <button
          type="button"
          className={`cf-tag cf-rise tag${hot ? ' open' : ''}`}
          aria-label={label}
          style={{ animationDelay: `${delay}ms` }}
          onPointerEnter={() => hover(coin.id)}
          onPointerLeave={() => hover(null)}
          onFocus={() => hover(coin.id)}
          onBlur={() => hover(null)}
          onClick={() => focus(coin.id)}
        >
          <span key={tick} className={`tag-tint ${up ? 'up' : 'down'}`} />
          <span className="tag-row">
            <Glyph id={coin.id} symbol={coin.symbol} size={26} />
            <span className="tag-text">
              <span className="tag-head">
                <span className="tag-ticker">{coin.symbol}</span>
                <span className="tag-chg" style={{ color: up ? '#9BCB86' : '#E0917A' }}>{formatChange(coin.change24h)}</span>
              </span>
              <span key={formatPrice(coin.price)} className="tag-price">{formatPrice(coin.price)}</span>
            </span>
          </span>
        </button>
      </div>
    </div>
  )
}
