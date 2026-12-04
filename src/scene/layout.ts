import type { Coin } from '../data/market'

export type ModelKey = 'btc' | 'eth' | 'usdt' | 'broadleaf' | 'pine'

export const MODELS: Record<ModelKey, string> = {
  btc: '/models/btc_oak.glb',
  eth: '/models/eth_tree.glb',
  usdt: '/models/usdt_bonsai.glb',
  broadleaf: '/models/generic_broadleaf.glb',
  pine: '/models/generic_pine.glb',
}

/** Signature trees keep their own model and spot in the clearing. */
const SIGNATURE: Record<string, { model: ModelKey; pos: [number, number] }> = {
  bitcoin: { model: 'btc', pos: [1.5, 0] },
  ethereum: { model: 'eth', pos: [-2.9, 2.9] },
  tether: { model: 'usdt', pos: [4.4, 3.6] },
}

/** The rest of the top ten stand close behind them, nearest first: one small grove, not a forest. */
const SLOTS: [number, number][] = [
  [-5.2, -2.6], [5.8, -3.6], [-1.2, -5.4], [2.9, -8], [-6.6, -7.6], [8.2, -8.8], [0.4, -11.5],
]

const PINES = new Set(['usd-coin', 'tron', 'cardano', 'binancecoin'])

export type Placed = {
  coin: Coin
  model: ModelKey
  signature: boolean
  x: number
  z: number
  /** World height of the tree, from its market cap on a log scale. */
  height: number
  yaw: number
}

export function placeTrees(coins: Coin[]): Placed[] {
  const caps = coins.map((c) => Math.log(c.marketCap))
  const lo = Math.min(...caps)
  const hi = Math.max(...caps)
  let slot = 0
  return coins.map((coin, i) => {
    const sig = SIGNATURE[coin.id]
    const n = hi > lo ? (caps[i] - lo) / (hi - lo) : 1
    const [x, z] = sig ? sig.pos : SLOTS[slot++ % SLOTS.length]
    return {
      coin,
      model: sig ? sig.model : PINES.has(coin.id) ? 'pine' : 'broadleaf',
      signature: !!sig,
      x,
      z,
      height: 2.4 + 4.4 * n,
      yaw: sig ? 0 : ((i * 2.399) % (Math.PI * 2)),
    }
  })
}
