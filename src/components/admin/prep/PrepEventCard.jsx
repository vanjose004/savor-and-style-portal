import { Users, MapPin, Printer, Gift, Truck } from 'lucide-react'
import Card from '../../ui/Card'
import Button from '../../ui/Button'
import { formatTime } from '../../../lib/utils'
import { LECHON_NOTE } from '../../../lib/constants'
import { getTeamParts } from './prepHelpers'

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

// Ready ticks are on-screen only — ephemeral kitchen-prep state, never
// written to Supabase, so they're owned entirely by the parent's local
// state and just rendered/toggled here.
export default function PrepEventCard({ booking, readyDishes, onToggleReady, onOpen, onPrint, printing }) {
  const confirmedDishes = (booking.booking_menu_items ?? []).filter((item) => item.status === 'confirmed')
  const team = getTeamParts(booking)

  return (
    <Card className="flex flex-col gap-3">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 cursor-pointer" onClick={onOpen}>
          <h3 className="text-base font-semibold text-text-dark truncate hover:text-wine transition-colors">
            {booking.clients?.name ?? 'Unknown client'}
          </h3>
          <p className="text-sm text-text-muted">{booking.event_time ? formatTime(booking.event_time) : 'No time set'}</p>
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

      <div>
        <p className="text-xs font-semibold text-text-muted uppercase tracking-wide mb-1.5">Menu</p>
        {confirmedDishes.length === 0 ? (
          <p className="text-sm text-text-muted italic">Walang menu pa</p>
        ) : (
          <ul className="space-y-1">
            {confirmedDishes.map((dish) => (
              <li key={dish.dish_name} className="flex items-center gap-2 text-sm text-text-dark">
                <input
                  type="checkbox"
                  className="rounded border-gold/40 text-wine focus:ring-2 focus:ring-wine/30 shrink-0"
                  checked={readyDishes.has(dish.dish_name)}
                  onChange={() => onToggleReady(dish.dish_name)}
                />
                <span className={readyDishes.has(dish.dish_name) ? 'line-through text-text-muted' : ''}>
                  {dish.dish_name}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>

      {booking.special_requests && (
        <div className="border-t border-gold/10 pt-2">
          <p className="text-xs font-semibold text-text-muted uppercase tracking-wide mb-1">Special Requests</p>
          <p className="text-sm text-text-dark whitespace-pre-wrap">{booking.special_requests}</p>
        </div>
      )}

      <div className="border-t border-gold/10 pt-2 space-y-1">
        <TeamLine label="Captain" name={team.captain} />
        <TeamLine label="Chef" name={team.chef} />
        <TeamLine label="Driver" name={team.driver} />
      </div>

      <Button variant="secondary" size="sm" onClick={onPrint} disabled={printing} className="print:hidden self-start">
        <Printer className="w-4 h-4" />
        {printing ? 'Preparing…' : 'Print kitchen sheet'}
      </Button>
    </Card>
  )
}
