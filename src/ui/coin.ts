/** Coin glyph and colours shared by the tags and the panel. */
export const ACCENT: Record<string, { glyph: string; color: string; ring: string }> = {
  bitcoin: { glyph: '₿', color: '#E8BE78', ring: 'rgba(232,190,120,0.55)' },
  ethereum: { glyph: '', color: '#C3A8EA', ring: 'rgba(195,168,234,0.55)' },
  tether: { glyph: '₮', color: '#A9D39A', ring: 'rgba(169,211,154,0.5)' },
}

export function accentFor(id: string, symbol: string) {
  return ACCENT[id] ?? { glyph: symbol.slice(0, 1), color: '#E8BE78', ring: 'rgba(232,190,120,0.55)' }
}
