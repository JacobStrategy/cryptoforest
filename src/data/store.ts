import { create } from 'zustand'
import { SAMPLE, fetchTopTen, type Coin, type MarketStatus } from './market'

/** Hour of day on the visitor's own clock. `?hour=17.75` pins it, for previews. */
function localHour() {
  const pinned = parseFloat(new URLSearchParams(location.search).get('hour') ?? '')
  if (!Number.isNaN(pinned)) return Math.min(24, Math.max(0, pinned))
  const d = new Date()
  return d.getHours() + d.getMinutes() / 60
}

type ForestState = {
  coins: Coin[]
  status: MarketStatus
  updatedAt: Date | null
  /** The visitor's local time of day, 0–24. Drives the sky and the sun. */
  hour: number
  /** Bumped by each price update so tags can flash. */
  tick: number
  hoveredId: string | null
  /** Tree the camera has glided in to; its panel is open. */
  focusId: string | null
  dragged: boolean
  hover: (id: string | null) => void
  focus: (id: string | null) => void
  setDragged: () => void
  syncClock: () => void
  load: () => Promise<void>
}

export const useForest = create<ForestState>((set, get) => ({
  coins: SAMPLE,
  status: 'loading',
  updatedAt: null,
  hour: localHour(),
  tick: 0,
  hoveredId: null,
  focusId: null,
  dragged: false,
  hover: (hoveredId) => set({ hoveredId }),
  focus: (focusId) => set({ focusId, hoveredId: null }),
  setDragged: () => { if (!get().dragged) set({ dragged: true }) },
  syncClock: () => set({ hour: localHour() }),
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

/** The last 24 hourly prices, oldest first, ending at the live price. */
export function last24h(c: Coin) {
  return c.sparkline.slice(-24)
}
