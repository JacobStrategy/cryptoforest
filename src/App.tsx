import { useEffect, useState } from 'react'
import { Hero } from './scene/Hero'
import { SunScrubber } from './ui/SunScrubber'
import { useForest, coinView } from './data/store'
import { formatChange } from './data/market'

const Leaf = ({ size, stroke = 1.4 }: { size: number; stroke?: number }) => (
  <svg width={size} height={size} viewBox="0 0 28 28" fill="none" stroke="currentColor" strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d="M14 25V13" />
    <path d="M14 15C8 15 5 11 5 5.5C10.5 5.5 14 9 14 15Z" />
    <path d="M14 12.5C14 7.5 17.5 4 23 4C23 9.5 19.5 12.5 14 12.5Z" />
  </svg>
)

function useNarrow() {
  const [narrow, setNarrow] = useState(() => window.innerWidth < 720)
  useEffect(() => {
    const on = () => setNarrow(window.innerWidth < 720)
    window.addEventListener('resize', on)
    return () => window.removeEventListener('resize', on)
  }, [])
  return narrow
}

export default function App() {
  const load = useForest((s) => s.load)
  const status = useForest((s) => s.status)
  const dragged = useForest((s) => s.dragged)
  const narrow = useNarrow()

  useEffect(() => {
    load()
    const id = setInterval(load, 60_000)
    return () => clearInterval(id)
  }, [load])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        const s = useForest.getState()
        s.select(null)
        s.walk(null)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const explore = (e: React.MouseEvent) => {
    e.preventDefault()
    const s = useForest.getState()
    s.walk(s.walkId ? null : 'bitcoin')
  }

  return (
    <main className="hero">
      <div className="stage" aria-label="A 3D forest where each tree is one of the ten largest cryptocurrencies">
        <Hero />
      </div>
      <div className="veil" aria-hidden />

      <header className="cf-fade nav" style={{ animationDelay: '200ms' }}>
        <a href="/" className="logo">
          <span className="logo-mark"><Leaf size={narrow ? 24 : 28} stroke={narrow ? 1.5 : 1.4} /></span>
          <span className="logo-word">CryptoForest</span>
        </a>
        {narrow ? (
          <button type="button" className="menu" aria-label="Open menu">
            <svg width="22" height="22" viewBox="0 0 22 22" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" aria-hidden><path d="M3 8h16M7 14h12" /></svg>
          </button>
        ) : (
          <nav aria-label="Primary" className="links">
            <a href="#" aria-current="page">Forest<span className="cur" /></a>
            <a href="#">Market</a>
            <a href="#">Garden</a>
            <a href="#">About</a>
          </nav>
        )}
      </header>

      <section className="copy">
        <div className="cf-rise eyebrow" style={{ animationDelay: '400ms' }}>
          <span className="rule" />
          <span>THE LIVING MARKET</span>
          {!narrow && <span className="rule" />}
        </div>
        <h1 className="cf-rise" style={{ animationDelay: '550ms' }}>
          CryptoForest
          <svg className="leaf" viewBox="0 0 30 30" aria-hidden>
            <path d="M3 27C3 13 13 4 28 3C27 18 18 27 3 27Z" fill="#8FBF6E" />
            {!narrow && <path d="M5 25C11 18 17 12 24 7" stroke="#2C3D22" strokeWidth="1.2" fill="none" />}
          </svg>
        </h1>
        <p className="cf-rise tagline" style={{ animationDelay: '750ms' }}>
          Every coin is a seed.<br />Every market is a season.
        </p>
        <div className="cf-rise ctas" style={{ animationDelay: '950ms' }}>
          <a href="#" className="cf-btn cf-btn-primary" onClick={explore}>
            Explore the Forest
            <svg width={narrow ? 16 : 18} height={narrow ? 16 : 18} viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M3 9h12M10.5 4.5 15 9l-4.5 4.5" /></svg>
          </a>
          <a href="#" className="cf-btn cf-btn-ghost"><Leaf size={narrow ? 16 : 18} stroke={1.8} />My Garden</a>
        </div>
      </section>

      {narrow && <EdgeChips />}

      <div className={`cf-fade hint${dragged ? ' gone' : ''}`} style={{ animationDelay: '1800ms' }}>
        {!narrow && (
          <span className="cf-drift">
            <svg width="22" height="22" viewBox="0 0 22 22" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden><circle cx="11" cy="11" r="9.5" opacity="0.5" /><path d="M6 11h10M8.5 8.5 6 11l2.5 2.5M13.5 8.5 16 11l-2.5 2.5" /></svg>
          </span>
        )}
        {narrow ? 'SWIPE TO EXPLORE' : 'DRAG TO EXPLORE'}
      </div>

      <SunScrubber narrow={narrow} />

      {!narrow && (
        <div className={`cf-fade live s-${status}`} style={{ animationDelay: '1800ms' }} title={status === 'sample' ? 'The live feed did not answer; showing sample prices and retrying every minute' : 'Live from CoinGecko'}>
          <span className="live-dot" />
          {status === 'sample' ? 'SAMPLE' : 'LIVE'}
        </div>
      )}
    </main>
  )
}

/** On phones only Bitcoin wears a tag; Ether and Tether sit as chips at the edges that walk you over. */
function EdgeChips() {
  const coins = useForest((s) => s.coins)
  const hour = useForest((s) => s.hour)
  const scrubbed = useForest((s) => s.scrubbed)
  const walk = useForest((s) => s.walk)
  const chip = (id: string, side: 'left' | 'right', ring: string, arrow: string) => {
    const c = coins.find((x) => x.id === id)
    if (!c) return null
    const v = coinView(c, hour, scrubbed)
    const chg = formatChange(v.change24h)
    return (
      <button type="button" className={`cf-fade chip ${side}`} style={{ borderColor: ring, animationDelay: '1500ms' }} aria-label={`Walk to the ${c.symbol} tree, ${chg}`} onClick={() => walk(useForest.getState().walkId === id ? null : id)}>
        {side === 'left' && <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke={arrow} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M9 3 5 7l4 4" /></svg>}
        {c.symbol} <span style={{ color: v.change24h >= 0 ? '#9BCB86' : '#E0917A' }}>{chg}</span>
        {side === 'right' && <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke={arrow} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="m5 3 4 4-4 4" /></svg>}
      </button>
    )
  }
  return (
    <>
      {chip('ethereum', 'left', 'rgba(195,168,234,0.45)', '#C3A8EA')}
      {chip('tether', 'right', 'rgba(169,211,154,0.45)', '#A9D39A')}
    </>
  )
}
