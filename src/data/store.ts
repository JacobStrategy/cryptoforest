import { create } from 'zustand'
import { SAMPLE, fetchTopTen, type Coin, type MarketStatus } from './market'

/** Hour of day the hero opens on: golden hour. */
export const DEFAULT_HOUR = 17.75

type ForestState = {
  coins: Coin[]
  status: MarketStatus
  updatedAt: Date | null
  /** Clock hour on the sun arc, 0–24. Drives the sky, the sun and, once scrubbed, the prices. */
  hour: number
  /** False until the visitor moves the sun: until then every tag shows the live price. */
  scrubbed: boolean
  /** Bumped by each price update so tags can flash. */
  tick: number
  selectedId: string | null
  hoveredId: string | null
  /** Tree the camera has walked up to. */
  walkId: string | null
  dragged: boolean
  setHour: (h: number) => void
  select: (id: string | null) => void
  hover: (id: string | null) => void
  walk: (id: string | null) => void
  setDragged: () => void
  load: () => Promise<void>
}

export const useForest = create<ForestState>((set, get) => ({
  coins: SAMPLE,
  status: 'loading',
  updatedAt: null,
  hour: DEFAULT_HOUR,
  scrubbed: false,
  tick: 0,
  selectedId: null,
  hoveredId: null,
  walkId: null,
  dragged: false,
  setHour: (hour) => set({ hour: Math.min(24, Math.max(0, hour)), scrubbed: true }),
  select: (selectedId) => set({ selectedId }),
  hover: (hoveredId) => set({ hoveredId }),
  walk: (walkId) => set({ walkId }),
  setDragged: () => { if (!get().dragged) set({ dragged: true }) },
  load: async () => {
    try {
      const coins = await fetchTopTen(AbortSignal.timeout(8000))
      if (coins.length < 5) throw new Error('Too few coins')
      set({ coins, status: 'live', updatedAt: new Date(), tick: get().tick + 1 })
    } catch {
      if (get().status !== 'live') set({ status: 'sample', updatedAt: new Date() })
    }
  },
}))

/**
 * Price, market cap, 24h move and 24h sparkline of a coin. Live until the sun is
 * scrubbed; then read at the latest moment the clock showed that hour.
 */
export function coinView(c: Coin, hour: number, scrubbed: boolean) {
  const s = c.sparkline
  const last = s.length - 1
  const now = new Date()
  let back = scrubbed ? now.getHours() + now.getMinutes() / 60 - hour : 0
  if (back < 0) back += 24
  const x = Math.max(0, last - back)
  const at = (v: number) => {
    const i = Math.floor(v)
    return i >= last ? s[last] : s[i] + (s[i + 1] - s[i]) * (v - i)
  }
  const ratio = at(x) / s[last]
  const change24h = back < 0.01 ? c.change24h : (at(x) / at(Math.max(0, x - 24)) - 1) * 100
  const spark = Array.from({ length: 24 }, (_, i) => at(Math.max(0, x - 23 + i)))
  return { price: c.price * ratio, marketCap: c.marketCap * ratio, change24h, spark }
}
