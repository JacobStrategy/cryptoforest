/**
 * Each of the top coins grows as its own species. The species says something
 * about the coin: Bitcoin is the old oak everything grew around, Ethereum is
 * built of crystal (programmable, faceted), Solana is fast-growing bamboo,
 * stablecoins are evergreens that hardly change with the seasons.
 */
export type SpeciesKind =
  | 'oak' | 'crystal' | 'bamboo' | 'evergreen' | 'blossom'
  | 'ginkgo' | 'maple' | 'bonsai' | 'willow' | 'birch'

export type Species = {
  kind: SpeciesKind
  label: string
  /** Main foliage colour when the coin is flat on the day. */
  leaf: string
  /** Optional second foliage colour mixed into the canopy. */
  leaf2?: string
  bark: string
  /** Glow used for veins, crystals and the selection ring. */
  glow: string
}

const SPECIES: Record<string, Species> = {
  bitcoin: { kind: 'oak', label: 'Golden-veined oak', leaf: '#5FA66A', leaf2: '#D2A84E', bark: '#4B3B2B', glow: '#F2C66D' },
  ethereum: { kind: 'crystal', label: 'Crystal tree', leaf: '#B7A6F4', bark: '#9A93B8', glow: '#CFC3FF' },
  tether: { kind: 'evergreen', label: 'Evergreen fir', leaf: '#2F8A68', bark: '#4A3A2C', glow: '#5FD3A2' },
  'usd-coin': { kind: 'evergreen', label: 'Blue spruce', leaf: '#4C86A8', bark: '#4A3A2C', glow: '#8CC4E8' },
  ripple: { kind: 'blossom', label: 'Cherry blossom', leaf: '#EBA9BF', bark: '#5A3E3A', glow: '#FFD3E1' },
  binancecoin: { kind: 'ginkgo', label: 'Ginkgo', leaf: '#E8BE58', bark: '#5B4630', glow: '#FFE08A' },
  solana: { kind: 'bamboo', label: 'Bamboo grove', leaf: '#62D2A9', bark: '#7FC98F', glow: '#9B7CFF' },
  dogecoin: { kind: 'maple', label: 'Autumn maple', leaf: '#E48A4C', bark: '#55392A', glow: '#FFB36B' },
  tron: { kind: 'willow', label: 'Weeping willow', leaf: '#A9C97C', bark: '#4E4030', glow: '#E7F5A0' },
  cardano: { kind: 'bonsai', label: 'Bonsai pine', leaf: '#3F9C86', bark: '#5A4434', glow: '#7FE0C8' },
}

const FALLBACKS: Species[] = [
  { kind: 'birch', label: 'Silver birch', leaf: '#9CCB78', bark: '#E6E1D3', glow: '#D6F0A8' },
  { kind: 'maple', label: 'Red maple', leaf: '#C86A5C', bark: '#4B3328', glow: '#FF9C8A' },
  { kind: 'ginkgo', label: 'Linden', leaf: '#BFD36A', bark: '#5A4A35', glow: '#EAF59A' },
  { kind: 'willow', label: 'Silver willow', leaf: '#8FB8A0', bark: '#4E4538', glow: '#C8F0DA' },
]

export function speciesFor(id: string, rank: number): Species {
  return SPECIES[id] ?? FALLBACKS[rank % FALLBACKS.length]
}

/** Small seeded RNG so a tree keeps its shape between renders and reloads. */
export function rng(seed: string) {
  let h = 2166136261
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619)
  return () => {
    h += 0x6d2b79f5
    let t = h
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
