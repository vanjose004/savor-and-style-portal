import { isSeasonActive } from '../../config/season'

// Inline SVG, not an emoji — renders nothing outside the season window.
export default function Star({ className = '', color = '#B98B3E', size = 14 }) {
  if (!isSeasonActive()) return null

  return (
    <svg viewBox="0 0 24 24" width={size} height={size} className={className} fill={color} aria-hidden="true">
      <path d="M12 2l2.39 6.64L21 9.27l-5.18 4.73L17.27 21 12 17.27 6.73 21l1.45-7-5.18-4.73 6.61-.63L12 2z" />
    </svg>
  )
}
