import { isSeasonActive } from '../../config/season'

const LIGHT_COLORS = ['#E8C98A', '#FFFDF8', '#8FD1A8', '#F0A59B']
const LIGHT_COUNT = 28

// A thin strip of small repeating "lights" — purely decorative, so it's
// hidden from screen readers and renders nothing at all outside the season
// window (or when manually switched off in src/config/season.js).
export default function Garland({ className = '' }) {
  if (!isSeasonActive()) return null

  return (
    <div className={`flex items-center justify-center gap-3 overflow-hidden ${className}`} aria-hidden="true">
      {Array.from({ length: LIGHT_COUNT }).map((_, i) => (
        <span
          key={i}
          className="w-1.5 h-1.5 rounded-full shrink-0"
          style={{ backgroundColor: LIGHT_COLORS[i % LIGHT_COLORS.length] }}
        />
      ))}
    </div>
  )
}
