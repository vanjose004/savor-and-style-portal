import { isSeasonActive } from '../../config/season'

// Fixed positions, not randomized per render — this is static decoration
// (explicitly no animation per spec), not a particle effect.
const DOTS = [
  { top: '8%', left: '12%', size: 3 },
  { top: '20%', left: '70%', size: 2 },
  { top: '35%', left: '40%', size: 4 },
  { top: '15%', left: '88%', size: 2 },
  { top: '55%', left: '20%', size: 3 },
  { top: '65%', left: '60%', size: 2 },
  { top: '42%', left: '8%', size: 2 },
  { top: '75%', left: '85%', size: 3 },
  { top: '28%', left: '55%', size: 2 },
  { top: '60%', left: '38%', size: 3 },
]

// Absolutely positioned over whatever parent renders it — the parent must
// have `relative` positioning. Purely decorative: hidden from screen
// readers, renders nothing outside the season window.
export default function Snow({ className = '' }) {
  if (!isSeasonActive()) return null

  return (
    <div className={`absolute inset-0 pointer-events-none overflow-hidden ${className}`} aria-hidden="true">
      {DOTS.map((dot, i) => (
        <span
          key={i}
          className="absolute rounded-full bg-white"
          style={{ top: dot.top, left: dot.left, width: dot.size, height: dot.size, opacity: 0.45 }}
        />
      ))}
    </div>
  )
}
