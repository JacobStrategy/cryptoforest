import { useMemo } from 'react'
import { coinAt, useForest } from '../data/store'
import { formatCap, formatChange, formatPrice } from '../data/market'
import { speciesFor } from '../scene/species'

function reading(change: number, stable: boolean) {
  if (stable) return 'Evergreen. Pegged to the dollar, it keeps its needles through every season.'
  if (change > 4) return 'In full bloom. New growth all through the canopy today.'
  if (change > 0.5) return 'Leaves full and bright. A good day in the clearing.'
  if (change > -0.5) return 'Still air. The tree is holding its shape.'
  if (change > -4) return 'A few leaves turning. Some colour draining from the canopy.'
  return 'Shedding leaves. The tree is pulling its strength back into the roots.'
}

export function CoinCard() {
  const coins = useForest((s) => s.coins)
  const selectedId = useForest((s) => s.selectedId)
  const time = useForest((s) => s.time)
  const select = useForest((s) => s.select)
  const coin = coins.find((c) => c.id === selectedId)

  const spark = useMemo(() => {
    if (!coin) return null
    const s = coin.sparkline
    const min = Math.min(...s)
    const max = Math.max(...s)
    const pts = s.map((v, i) => `${(i / (s.length - 1)) * 240},${54 - ((v - min) / (max - min || 1)) * 48}`)
    return { line: 'M' + pts.join(' L'), area: `M0,60 L${pts.join(' L')} L240,60 Z` }
  }, [coin])

  if (!coin || !spark) return null
  const at = coinAt(coin, time)
  const species = speciesFor(coin.id, coin.rank)
  const stable = Math.abs(coin.price - 1) < 0.03 && Math.abs(coin.change7d) < 1
  const up = coin.change7d >= 0
  const cursorX = time * 240

  return (
    <aside className="card" aria-label={`${coin.name} details`}>
      <header className="card-head">
        <div>
          <p className="card-species">{species.label}</p>
          <h2 className="card-name">{coin.name} <span>{coin.symbol}</span></h2>
        </div>
        <button className="card-close" onClick={() => select(null)} aria-label="Close">
          <svg viewBox="0 0 12 12" width="12" height="12"><path d="M2 2l8 8M10 2l-8 8" /></svg>
        </button>
      </header>

      <p className="card-price">{formatPrice(at.price)}</p>
      <p className={`card-move ${at.change24h >= 0 ? 'up' : 'down'}`}>{formatChange(at.change24h)} over 24 hours</p>

      <svg className="card-spark" viewBox="0 0 240 60" preserveAspectRatio="none" aria-hidden>
        <defs>
          <linearGradient id="sparkFill" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor={up ? '#72B879' : '#BC6957'} stopOpacity="0.35" />
            <stop offset="1" stopColor={up ? '#72B879' : '#BC6957'} stopOpacity="0" />
          </linearGradient>
        </defs>
        <path d={spark.area} fill="url(#sparkFill)" />
        <path d={spark.line} className={up ? 'up' : 'down'} />
        <line x1={cursorX} x2={cursorX} y1="0" y2="60" className="spark-cursor" />
      </svg>

      <dl className="card-stats">
        <div><dt>Market cap</dt><dd>{formatCap(at.marketCap)}</dd></div>
        <div><dt>7 days</dt><dd className={up ? 'up' : 'down'}>{formatChange(coin.change7d)}</dd></div>
        <div><dt>Rank</dt><dd>{coin.rank}</dd></div>
      </dl>

      <p className="card-reading">{reading(at.change24h, stable)}</p>
    </aside>
  )
}
