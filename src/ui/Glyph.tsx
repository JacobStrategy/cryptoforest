import { accentFor } from './coin'

/** The coin's mark in a thin ring of its own colour. */
export function Glyph({ id, symbol, size = 30 }: { id: string; symbol: string; size?: number }) {
  const a = accentFor(id, symbol)
  return (
    <span className="glyph" style={{ width: size, height: size, borderColor: a.ring, color: a.color, fontSize: size * 0.57 }}>
      {id === 'ethereum' ? (
        <svg width={size * 0.4} height={size * 0.6} viewBox="0 0 12 18" aria-hidden>
          <path d="M6 0 12 9.2 6 12.6 0 9.2Z" fill="currentColor" opacity="0.95" />
          <path d="M6 13.8 12 10.4 6 18 0 10.4Z" fill="currentColor" opacity="0.6" />
        </svg>
      ) : (
        <span>{a.glyph}</span>
      )}
    </span>
  )
}
