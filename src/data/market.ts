export type Coin = {
  id: string
  symbol: string
  name: string
  rank: number
  price: number
  marketCap: number
  change24h: number
  change7d: number
  /** Hourly prices over the last 7 days, oldest first. */
  sparkline: number[]
}

export type MarketStatus = 'loading' | 'live' | 'sample'

/** Wrapped and staked tokens mirror another coin, so they would plant a duplicate tree. */
const SKIP = new Set([
  'staked-ether', 'wrapped-bitcoin', 'wrapped-steth', 'weth', 'wrapped-eeth',
  'coinbase-wrapped-btc', 'binance-bridged-usdt-bnb-smart-chain', 'binance-peg-weth',
  'usds', 'ethena-staked-usde', 'lido-staked-ether', 'wrapped-beacon-eth',
])

const ENDPOINT =
  'https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&order=market_cap_desc' +
  '&per_page=20&page=1&sparkline=true&price_change_percentage=24h,7d'

type GeckoCoin = {
  id: string
  symbol: string
  name: string
  current_price: number
  market_cap: number
  market_cap_rank: number
  price_change_percentage_24h: number | null
  price_change_percentage_7d_in_currency?: number | null
  sparkline_in_7d?: { price: number[] }
}

export async function fetchTopTen(signal?: AbortSignal): Promise<Coin[]> {
  const res = await fetch(ENDPOINT, { signal, headers: { accept: 'application/json' } })
  if (!res.ok) throw new Error(`CoinGecko answered ${res.status}`)
  const rows = (await res.json()) as GeckoCoin[]
  return rows
    .filter((r) => !SKIP.has(r.id))
    .slice(0, 10)
    .map((r, i) => ({
      id: r.id,
      symbol: r.symbol.toUpperCase(),
      name: r.name,
      rank: i + 1,
      price: r.current_price,
      marketCap: r.market_cap,
      change24h: r.price_change_percentage_24h ?? 0,
      change7d: r.price_change_percentage_7d_in_currency ?? 0,
      sparkline: downsample(r.sparkline_in_7d?.price ?? [], 168, r.current_price),
    }))
}

function downsample(src: number[], n: number, fallback: number): number[] {
  if (src.length < 2) return Array.from({ length: n }, () => fallback)
  const out: number[] = []
  for (let i = 0; i < n; i++) {
    const x = (i / (n - 1)) * (src.length - 1)
    const a = Math.floor(x)
    const b = Math.min(src.length - 1, a + 1)
    out.push(src[a] + (src[b] - src[a]) * (x - a))
  }
  return out
}

/** Deterministic random walk so the sample forest looks the same on every load. */
function lcg(seed: number) {
  let s = seed
  return () => ((s = (s * 16807) % 2147483647) / 2147483647) - 0.5
}
/** One shared market mood, so sample coins move together the way real ones do. */
const MARKET = (() => {
  const r = lcg(424242)
  return Array.from({ length: 168 }, () => r())
})()

function walk(seed: number, end: number, change7d: number, vol: number): number[] {
  const rnd = lcg(seed)
  const start = end / (1 + change7d / 100)
  const pts: number[] = []
  let noise = 0
  for (let i = 0; i < 168; i++) {
    noise = noise * 0.96 + (rnd() * 0.45 + MARKET[i] * 0.55) * vol
    const trend = start + (end - start) * (i / 167)
    pts.push(trend * (1 + noise * (1 - i / 167)))
  }
  pts[167] = end
  return pts
}

/**
 * Shown when the live feed can't be reached (offline, rate limited, blocked).
 * Figures are illustrative, and the UI labels them as sample data.
 */
export const SAMPLE: Coin[] = [
  ['bitcoin', 'BTC', 'Bitcoin', 94210, 1.87e12, 2.4, 5.1, 0.05],
  ['ethereum', 'ETH', 'Ethereum', 3384, 4.08e11, 3.6, 8.2, 0.07],
  ['tether', 'USDT', 'Tether', 1.0, 1.86e11, 0.01, 0.0, 0.0006],
  ['ripple', 'XRP', 'XRP', 2.21, 1.32e11, -1.9, 3.4, 0.09],
  ['binancecoin', 'BNB', 'BNB', 912, 1.27e11, 1.2, -2.1, 0.05],
  ['solana', 'SOL', 'Solana', 196.4, 1.06e11, 5.4, 12.6, 0.1],
  ['usd-coin', 'USDC', 'USDC', 1.0, 7.6e10, 0.0, 0.0, 0.0005],
  ['dogecoin', 'DOGE', 'Dogecoin', 0.231, 3.45e10, -4.3, -6.8, 0.12],
  ['tron', 'TRX', 'TRON', 0.292, 2.77e10, 0.6, 1.9, 0.04],
  ['cardano', 'ADA', 'Cardano', 0.71, 2.55e10, -2.7, -4.5, 0.1],
].map(([id, symbol, name, price, cap, c24, c7, vol], i) => ({
  id: id as string,
  symbol: symbol as string,
  name: name as string,
  rank: i + 1,
  price: price as number,
  marketCap: cap as number,
  change24h: c24 as number,
  change7d: c7 as number,
  sparkline: walk(i * 7919 + 17, price as number, c7 as number, vol as number),
}))

export function formatPrice(p: number): string {
  if (p >= 1000) return '$' + p.toLocaleString('en-US', { maximumFractionDigits: 0 })
  if (p >= 1) return '$' + p.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
  return '$' + p.toLocaleString('en-US', { minimumFractionDigits: 3, maximumFractionDigits: 4 })
}

export function formatCap(c: number): string {
  if (c >= 1e12) return '$' + (c / 1e12).toFixed(2) + 'T'
  if (c >= 1e9) return '$' + (c / 1e9).toFixed(1) + 'B'
  return '$' + (c / 1e6).toFixed(0) + 'M'
}

export function formatChange(c: number): string {
  const sign = c > 0 ? '+' : c < 0 ? '−' : ''
  return `${sign}${Math.abs(c).toFixed(2)}%`
}

/** Pearson correlation of hourly returns: how closely two coins move together. */
export function correlation(a: number[], b: number[]): number {
  const ra: number[] = []
  const rb: number[] = []
  for (let i = 1; i < Math.min(a.length, b.length); i++) {
    ra.push(a[i] / a[i - 1] - 1)
    rb.push(b[i] / b[i - 1] - 1)
  }
  const n = ra.length
  if (n < 3) return 0
  const ma = ra.reduce((s, v) => s + v, 0) / n
  const mb = rb.reduce((s, v) => s + v, 0) / n
  let num = 0, da = 0, db = 0
  for (let i = 0; i < n; i++) {
    num += (ra[i] - ma) * (rb[i] - mb)
    da += (ra[i] - ma) ** 2
    db += (rb[i] - mb) ** 2
  }
  return da && db ? num / Math.sqrt(da * db) : 0
}
