import { create } from 'zustand'
import { SAMPLE, fetchTopTen, type Coin, type MarketStatus } from './market'

type ForestState = {
  coins: Coin[]
  status: MarketStatus
  updatedAt: Date | null
  /** 0 = seven days ago, 1 = now. Drives the sun arc and every tree. */
  time: number
  playing: boolean
  selectedId: string | null
  hoveredId: string | null
  setTime: (t: number) => void
  setPlaying: (p: boolean) => void
  select: (id: string | null) => void
  hover: (id: string | null) => void
  load: () => Promise<void>
}

export const useForest = create<ForestState>((set, get) => ({
  coins: SAMPLE,
  status: 'loading',
  updatedAt: null,
  time: 1,
  playing: false,
  selectedId: null,
  hoveredId: null,
  setTime: (time) => set({ time: Math.min(1, Math.max(0, time)) }),
  setPlaying: (playing) => set({ playing, time: playing && get().time >= 0.999 ? 0 : get().time }),
  select: (selectedId) => set({ selectedId }),
  hover: (hoveredId) => set({ hoveredId }),
  load: async () => {
    try {
      const coins = await fetchTopTen(AbortSignal.timeout(8000))
      if (coins.length < 5) throw new Error('Too few coins')
      set({ coins, status: 'live', updatedAt: new Date() })
    } catch {
      if (get().status !== 'live') set({ status: 'sample', updatedAt: new Date() })
    }
  },
}))

export const isStable = (c: Coin) => Math.abs(c.price - 1) < 0.03 && Math.abs(c.change7d) < 1

/** Price, market cap and 24h move of a coin at a point on the seven-day timeline. */
export function coinAt(c: Coin, t: number) {
  const s = c.sparkline
  const last = s.length - 1
  const x = t * last
  const i = Math.floor(x)
  const price = i >= last ? s[last] : s[i] + (s[i + 1] - s[i]) * (x - i)
  const ratio = price / s[last]
  const marketCap = c.marketCap * ratio
  let change24h: number
  if (t >= 0.999) change24h = c.change24h
  else {
    const back = Math.max(0, x - 24)
    const j = Math.floor(back)
    const prev = s[j] + (s[Math.min(last, j + 1)] - s[j]) * (back - j)
    change24h = (price / prev - 1) * 100
  }
  return { price: c.price * ratio, marketCap, change24h }
}
