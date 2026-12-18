import { Users, MapPin, Printer, Gift, Truck } from 'lucide-react'
import Card from '../../ui/Card'
import Button from '../../ui/Button'
import { formatTime } from '../../../lib/utils'
import { LECHON_NOTE } from '../../../lib/constants'
import { getTeamParts, getDispatchInfo } from './prepHelpers'

function TeamLine({ label, name }) {
  return (
    <div className="flex items-baseline gap-1.5 text-sm">
      <span className="font-medium text-text-dark">{label}:</span>
      {name ? (
        <span className="text-text-dark">{name}</span>
      ) : (
        <span className="text-text-muted italic text-xs">Wala pang naka-assign</span>
      )}
    </div>
  )
}

// The whole card opens the booking drawer (for editing) — the print button
// stops that click from bubbling so it can do its own thing.
export default function PrepEventCard({ booking, onOpen, onPrint }) {
  const confirmedDishes = (booking.booking_menu_items ?? []).filter((item) => item.status === 'confirmed')
  const catering = (booking.services ?? ['catering']).includes('catering')
  const team = getTeamParts(booking)
  const dispatch = getDispatchInfo(booking)

  const handlePrintClick = (e) => {
    e.stopPropagation()
    onPrint()
  }

  return (
    <Card
      className="flex flex-col gap-3 cursor-pointer hover:border-wine/30 transition-colors"
      onClick={onOpen}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-base font-semibold text-text-dark truncate">{booking.clients?.name ?? 'Unknown client'}</h3>
          <p className="text-sm font-semibold text-wine">
            Dispatch {dispatch.time ? formatTime(dispatch.time) : '—'}
          </p>
          <p className="text-xs text-text-muted">
            Event {booking.event_time ? formatTime(booking.event_time) : '—'}
          </p>
        </div>
        <div className="flex items-center gap-1 text-text-muted shrink-0">
          <Users className="w-4 h-4" />
          <span className="text-sm font-medium text-text-dark">{booking.pax ?? '—'}</span>
        </div>
      </div>

      {booking.venue && (
        <div className="flex items-start gap-2 text-sm text-text-muted">
          <MapPin className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{booking.venue}</span>
        </div>
      )}

      {catering && (
        <div>
          <p className="text-xs font-semibold text-text-muted uppercase tracking-wide mb-1">Confirmed Dishes</p>
          {confirmedDishes.length > 0 ? (
            <ul className="space-y-0.5 text-sm text-text-dark">
              {confirmedDishes.map((dish, index) => (
                <li key={`${dish.dish_name}-${index}`} className="flex gap-1.5">
                  <span aria-hidden="true">•</span>
                  <span>{dish.dish_name}</span>
                </li>
              ))}
            </ul>
          ) : (
            <span className="text-sm text-text-muted italic">No menu confirmed yet</span>
          )}
        </div>
      )}

      {booking.freebies?.length > 0 && (
        <div className="flex items-start gap-2 text-sm text-text-muted">
          <Gift className="w-4 h-4 shrink-0 mt-0.5" />
          <p>{booking.freebies.map((f) => (f.quantity ? `${f.name} (${f.quantity})` : f.name)).join(', ')}</p>
        </div>
      )}

      {booking.lechon_chopping && (
        <div className="flex items-start gap-2 text-sm text-text-muted">
          <Truck className="w-4 h-4 shrink-0 mt-0.5" />
          <p>{LECHON_NOTE}</p>
        </div>
      )}

      {booking.special_requests && (
        <div className="border-t border-gold/10 pt-2">
          <p className="text-xs font-semibold text-text-muted uppercase tracking-wide mb-1">Client Notes</p>
          <p className="text-sm text-text-dark whitespace-pre-wrap">{booking.special_requests}</p>
        </div>
      )}

      <div className="border-t border-gold/10 pt-2 space-y-1">
        <TeamLine label="Captain" name={team.captain} />
        <TeamLine label="Chef" name={team.chef} />
        <TeamLine label="Driver" name={team.driver} />
      </div>

      <Button variant="secondary" size="sm" onClick={handlePrintClick} className="print:hidden self-start">
        <Printer className="w-4 h-4" />
        Print kitchen sheet
      </Button>
    </Card>
  )
}
