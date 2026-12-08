import { formatTime } from '../../lib/utils'
import { KIDS_EVENT_TYPES } from '../../lib/constants'

function getDateBlock(dateStr) {
  if (!dateStr) return { month: '—', day: '—', year: '' }
  const d = new Date(`${dateStr}T00:00:00`)
  return {
    month: d.toLocaleDateString('en-US', { month: 'short' }).toUpperCase(),
    day: d.getDate(),
    year: d.getFullYear(),
  }
}

// The card that overlaps the maroon header (negative margin, applied by the
// parent) — date block on the left, event facts on the right.
export default function EventSummaryCard({ booking }) {
  const { month, day, year } = getDateBlock(booking.event_date)
  const isKidsEvent = KIDS_EVENT_TYPES.includes(booking.event_type)

  return (
    <div className="relative z-10 rounded-xl bg-client-card border border-client-line shadow-md p-4 sm:p-5 flex gap-4">
      <div className="shrink-0 w-16 text-center rounded-lg bg-client-maroon text-white py-2 h-fit">
        <div className="text-[11px] font-semibold tracking-wide">{month}</div>
        <div className="text-2xl font-bold leading-none mt-0.5">{day}</div>
        <div className="text-[10px] text-white/70 mt-0.5">{year}</div>
      </div>
      <div className="min-w-0 flex-1">
        <h2 className="font-heading text-lg font-bold text-text-dark truncate">{booking.event_type}</h2>
        <p className="text-sm text-text-muted mt-0.5">
          {booking.event_time ? formatTime(booking.event_time) : 'Time TBA'} · {booking.pax ?? '—'} guests
          {isKidsEvent && (booking.num_adults || booking.num_kids)
            ? ` (${booking.num_adults ?? 0} adults, ${booking.num_kids ?? 0} kids)`
            : ''}
        </p>
        <p className="text-sm text-text-muted truncate">{booking.venue || 'Venue TBA'}</p>
        {booking.event_motif && <p className="text-sm text-text-muted">Motif: {booking.event_motif}</p>}
        {booking.special_requests && (
          <p className="text-sm text-text-dark mt-2 whitespace-pre-wrap">{booking.special_requests}</p>
        )}
      </div>
    </div>
  )
}
