import { useEffect, useState } from 'react'
import { Forest } from './scene/Forest'
import { SunArc } from './ui/SunArc'
import { CoinCard } from './ui/CoinCard'
import { useForest } from './data/store'

export default function App() {
  const load = useForest((s) => s.load)
  const status = useForest((s) => s.status)
  const updatedAt = useForest((s) => s.updatedAt)
  const selectedId = useForest((s) => s.selectedId)
  const [garden, setGarden] = useState(false)

  useEffect(() => {
    load()
    const id = setInterval(load, 60_000)
    return () => clearInterval(id)
  }, [load])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        useForest.getState().select(null)
        setGarden(false)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const time = updatedAt?.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })

  return (
    <main className={`hero${selectedId ? ' has-card' : ''}`}>
      <div className="stage" aria-hidden={false} aria-label="A 3D forest where each tree is one of the ten largest cryptocurrencies">
        <Forest />
      </div>

      <header className="bar">
        <a className="mark" href="/" aria-label="CryptoForest home">
          <svg viewBox="0 0 64 64" width="26" height="26" aria-hidden>
            <path d="M32 54V30" stroke="#D8BA76" strokeWidth="4" strokeLinecap="round" />
            <path d="M32 34c0-10 7-18 18-18 0 11-8 18-18 18z" fill="#72B879" />
            <path d="M32 41c0-8-6-14-15-14 0 9 6 14 15 14z" fill="#72B879" opacity=".65" />
          </svg>
          <span>CryptoForest</span>
        </a>
        <SunArc />
        <button className="garden-btn" onClick={() => setGarden((g) => !g)} aria-expanded={garden}>
          <svg viewBox="0 0 16 16" width="15" height="15" aria-hidden><path d="M8 14V8.5M8 9c0-3 2.2-5.5 5.5-5.5C13.5 6.8 11.2 9 8 9zM8 11c0-2.4-1.8-4.3-4.5-4.3 0 2.6 1.9 4.3 4.5 4.3z" /></svg>
          My garden
        </button>
      </header>

      {garden && (
        <div className="garden" role="dialog" aria-label="My garden">
          <p className="garden-title">Your garden grows here next</p>
          <p>Plant the coins you hold and they’ll take root in a grove of your own, growing and shedding with your portfolio.</p>
          <button onClick={() => setGarden(false)}>Keep exploring</button>
        </div>
      )}

      <section className="intro">
        <p className="eyebrow">THE LIVING MARKET</p>
        <h1>Every coin is a seed.<br />Every market is a season.</h1>
        <p className="sub">Explore. Plant. Grow.</p>
        <p className="hint">Drag to walk the clearing, then pick a tree to read it.</p>
      </section>

      <footer className="legend">
        <ul>
          <li><i className="k-size" />Taller tree, larger market cap</li>
          <li><i className="k-leaf" />Bright leaves rising, autumn leaves falling</li>
          <li><i className="k-root" />Glowing roots join coins that move together</li>
        </ul>
        <p className={`status s-${status}`}>
          <span className="dot" />
          {status === 'live' && <>Live from CoinGecko, updated {time}</>}
          {status === 'loading' && <>Reaching the market…</>}
          {status === 'sample' && <>Sample data: the live feed didn’t answer, retrying every minute</>}
        </p>
      </footer>

      <CoinCard />
    </main>
  )
}
