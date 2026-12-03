import { useEffect, useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import { Users } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { useToast } from '../../hooks/useToast'
import Card from '../../components/ui/Card'
import Spinner from '../../components/ui/Spinner'
import { formatCurrency, formatShortDate } from '../../lib/utils'

// Pipeline stage is derived, never stored — it always reflects the
// booking's real status/payment/menu state instead of a separate value
// that could drift out of sync with reality.
const STAGES = [
  { key: 'inquiry', label: 'Inquiry' },
  { key: 'reserved', label: 'Reserved' },
  { key: 'confirmed', label: 'Confirmed' },
  { key: 'menu_final', label: 'Menu Final' },
  { key: 'fully_paid', label: 'Fully Paid' },
  { key: 'done', label: 'Tapos' },
]

function getStage(booking) {
  if (booking.status === 'cancelled') return null
  if (booking.status === 'completed') return 'done'
  if (booking.status === 'pending') return (booking.payments?.length ?? 0) > 0 ? 'reserved' : 'inquiry'
  // status === 'confirmed'
  if (Number(booking.balance) <= 0) return 'fully_paid'
  if (booking.menu_confirmed) return 'menu_final'
  return 'confirmed'
}

export default function BookingsPipeline() {
  const { showToast } = useToast()
  const { openBookingDrawer, bookingsRefreshKey } = useOutletContext() ?? {}
  const [bookings, setBookings] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancelled = false

    async function load() {
      setLoading(true)
      const { data, error } = await supabase
        .from('bookings')
        .select('id, event_date, status, balance, menu_confirmed, pax, clients(name), payments(id)')
        .order('event_date', { ascending: true })

      if (cancelled) return

      if (error) {
        showToast(error.message, 'error')
      } else {
        setBookings(data ?? [])
      }
      setLoading(false)
    }

    load()
    return () => {
      cancelled = true
    }
  }, [showToast, bookingsRefreshKey])

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24">
        <Spinner className="w-8 h-8" />
      </div>
    )
  }

  const byStage = STAGES.reduce((acc, stage) => {
    acc[stage.key] = []
    return acc
  }, {})

  for (const booking of bookings) {
    const stage = getStage(booking)
    if (stage) byStage[stage].push(booking)
  }

  return (
    <div className="space-y-4">
      <div>
        <h1 className="font-heading text-2xl font-bold text-wine">Pipeline</h1>
        <p className="text-sm text-text-muted mt-1">
          Where every active booking stands, derived from its status, payments, and menu.
        </p>
      </div>

      <div className="flex gap-4 overflow-x-auto pb-4">
        {STAGES.map((stage) => (
          <div key={stage.key} className="w-72 shrink-0">
            <div className="flex items-center justify-between mb-2 px-1">
              <h2 className="text-sm font-semibold text-wine">{stage.label}</h2>
              <span className="text-xs font-medium text-text-muted bg-cream rounded-full px-2 py-0.5">
                {byStage[stage.key].length}
              </span>
            </div>
            <div className="space-y-2 min-h-[4rem]">
              {byStage[stage.key].length === 0 ? (
                <p className="text-xs text-text-muted italic px-1">No bookings here.</p>
              ) : (
                byStage[stage.key].map((booking) => (
                  <Card
                    key={booking.id}
                    className="!p-3 cursor-pointer hover:border-wine/30 transition-colors"
                    onClick={() => openBookingDrawer?.(booking.id)}
                  >
                    <p className="text-sm font-semibold text-text-dark truncate">
                      {booking.clients?.name ?? 'Unknown client'}
                    </p>
                    <p className="text-xs text-text-muted mt-0.5">{formatShortDate(booking.event_date)}</p>
                    <div className="flex items-center justify-between mt-2 text-xs">
                      <span className="flex items-center gap-1 text-text-muted">
                        <Users className="w-3 h-3" />
                        {booking.pax ?? '—'} pax
                      </span>
                      {Number(booking.balance) > 0 && (
                        <span className="font-medium text-danger">{formatCurrency(booking.balance)}</span>
                      )}
                    </div>
                  </Card>
                ))
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
