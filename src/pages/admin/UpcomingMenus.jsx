import { useEffect, useMemo, useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import {
  UtensilsCrossed,
  CalendarDays,
  Users,
  AlertCircle,
  MapPin,
  Gift,
  Truck,
  Printer,
  ClipboardList,
} from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { useToast } from '../../hooks/useToast'
import { cn, formatDate, formatTime, getDaysUntil } from '../../lib/utils'
import { LECHON_NOTE } from '../../lib/constants'
import Card from '../../components/ui/Card'
import Button from '../../components/ui/Button'
import StatCard from '../../components/ui/StatCard'
import Spinner from '../../components/ui/Spinner'
import EmptyState from '../../components/ui/EmptyState'
import ErrorBanner from '../../components/ui/ErrorBanner'

const DAY_FILTERS = [
  { value: 7, label: '7 Days' },
  { value: 14, label: '14 Days' },
  { value: 30, label: '30 Days' },
  { value: 'all', label: 'All' },
]

const BALANCE_DUE_DAYS = 7

function hasCatering(booking) {
  return (booking.services ?? ['catering']).includes('catering')
}

export default function UpcomingMenus() {
  const { showToast } = useToast()
  const { openBookingDrawer } = useOutletContext() ?? {}
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(null)
  const [bookings, setBookings] = useState([])
  const [dayFilter, setDayFilter] = useState(7)
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    let cancelled = false

    async function load() {
      setLoading(true)
      setLoadError(null)
      const todayStr = new Date().toISOString().slice(0, 10)

      const { data, error } = await supabase
        .from('bookings')
        .select(
          'id, event_date, event_time, pax, venue, status, special_requests, lechon_chopping, freebies, captain_id, balance, services, clients(name), booking_menu_items(dish_name, status)'
        )
        .in('status', ['confirmed', 'pending'])
        .gte('event_date', todayStr)
        .order('event_date', { ascending: true })

      if (cancelled) return

      if (error) {
        showToast(error.message, 'error')
        setLoadError(error.message)
        setBookings([])
      } else {
        setBookings(data ?? [])
      }
      setLoading(false)
    }

    load()

    return () => {
      cancelled = true
    }
  }, [showToast, reloadKey])

  const filteredBookings = useMemo(() => {
    if (dayFilter === 'all') return bookings
    const today = new Date()
    today.setHours(0, 0, 0, 0)
    const cutoff = new Date(today)
    cutoff.setDate(cutoff.getDate() + dayFilter)
    const cutoffStr = cutoff.toISOString().slice(0, 10)
    return bookings.filter((b) => b.event_date <= cutoffStr)
  }, [bookings, dayFilter])

  const stats = useMemo(() => {
    const totalPax = filteredBookings.reduce((sum, b) => sum + (b.pax ?? 0), 0)
    const withoutMenu = filteredBookings.filter(
      (b) => hasCatering(b) && !(b.booking_menu_items ?? []).some((item) => item.status === 'confirmed')
    ).length
    return { eventCount: filteredBookings.length, totalPax, withoutMenu }
  }, [filteredBookings])

  const groupedByDate = useMemo(() => {
    const groups = new Map()
    for (const booking of filteredBookings) {
      if (!groups.has(booking.event_date)) groups.set(booking.event_date, [])
      groups.get(booking.event_date).push(booking)
    }
    return Array.from(groups.entries())
  }, [filteredBookings])

  const needsAttention = useMemo(() => {
    const balanceDueCutoff = new Date()
    balanceDueCutoff.setDate(balanceDueCutoff.getDate() + BALANCE_DUE_DAYS)
    const balanceDueCutoffStr = balanceDueCutoff.toISOString().slice(0, 10)

    const noMenuYet = filteredBookings
      .filter((b) => hasCatering(b) && !(b.booking_menu_items ?? []).some((item) => item.status === 'confirmed'))
      .map((b) => ({ booking: b, daysLeft: getDaysUntil(b.event_date) }))

    const needsCaptain = filteredBookings.filter((b) => !b.captain_id)

    const busyDays = groupedByDate
      .filter(([, events]) => events.length >= 2)
      .map(([date, events]) => ({ date, count: events.length, totalPax: events.reduce((sum, e) => sum + (e.pax ?? 0), 0) }))

    const withBalanceDue = filteredBookings.filter(
      (b) => Number(b.balance) > 0 && b.event_date <= balanceDueCutoffStr
    )

    return { noMenuYet, needsCaptain, busyDays, withBalanceDue }
  }, [filteredBookings, groupedByDate])

  const handlePrint = () => window.print()

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24">
        <Spinner className="w-8 h-8" />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="font-heading text-2xl font-bold text-wine">Event Menu &amp; Prep</h1>
          <p className="text-sm text-text-muted mt-1">
            Upcoming confirmed and pending events with their menu choices, so you know what to buy and prep.
          </p>
        </div>
        <Button variant="secondary" onClick={handlePrint} className="print:hidden">
          <Printer className="w-4 h-4" />
          Print
        </Button>
      </div>

      {loadError && <ErrorBanner message={loadError} onRetry={() => setReloadKey((k) => k + 1)} />}

      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        <StatCard icon={CalendarDays} label="Events" value={stats.eventCount} />
        <StatCard icon={Users} label="Total Pax" value={stats.totalPax} />
        <StatCard icon={AlertCircle} label="No Menu Yet" value={stats.withoutMenu} />
      </div>

      <div className="flex gap-2 overflow-x-auto print:hidden">
        {DAY_FILTERS.map((filter) => (
          <button
            key={filter.value}
            type="button"
            onClick={() => setDayFilter(filter.value)}
            className={cn(
              'shrink-0 min-h-11 px-4 rounded-full text-sm font-medium border transition-colors whitespace-nowrap',
              dayFilter === filter.value ? 'text-white border-wine' : 'text-text-muted border-gold/30'
            )}
            style={dayFilter === filter.value ? { backgroundColor: '#6B1A1A' } : undefined}
          >
            {filter.label}
          </button>
        ))}
      </div>

      <div className="flex flex-col lg:flex-row gap-6">
        <div className="flex-1 min-w-0 space-y-6">
          {groupedByDate.length === 0 ? (
            <EmptyState
              icon={UtensilsCrossed}
              title="No upcoming events"
              description="Confirmed and pending events in this range will appear here."
            />
          ) : (
            groupedByDate.map(([eventDate, events]) => (
              <div key={eventDate} className="space-y-3">
                <h2 className="font-heading text-sm font-semibold text-wine uppercase tracking-wide">
                  {formatDate(eventDate)}
                </h2>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {events.map((booking) => {
                    const confirmedDishes = (booking.booking_menu_items ?? [])
                      .filter((item) => item.status === 'confirmed')
                      .map((item) => item.dish_name)
                    const catering = hasCatering(booking)

                    return (
                      <Card
                        key={booking.id}
                        className="flex flex-col gap-3 cursor-pointer hover:border-wine/30 transition-colors"
                        onClick={() => openBookingDrawer?.(booking.id)}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <h3 className="text-base font-semibold text-text-dark truncate">
                              {booking.clients?.name ?? 'Unknown client'}
                            </h3>
                            <p className="text-sm text-text-muted">
                              {booking.event_time ? formatTime(booking.event_time) : 'No time set'}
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
                            <p className="text-xs font-semibold text-text-muted uppercase tracking-wide mb-1">
                              Confirmed Dishes
                            </p>
                            {confirmedDishes.length > 0 ? (
                              <ul className="space-y-0.5 text-sm text-text-dark">
                                {confirmedDishes.map((dish, index) => (
                                  <li key={`${dish}-${index}`} className="flex gap-1.5">
                                    <span aria-hidden="true">•</span>
                                    <span>{dish}</span>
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
                            <p>
                              {booking.freebies.map((f) => (f.quantity ? `${f.name} (${f.quantity})` : f.name)).join(', ')}
                            </p>
                          </div>
                        )}

                        {booking.lechon_chopping && (
                          <div className="flex items-start gap-2 text-sm text-text-muted">
                            <Truck className="w-4 h-4 shrink-0 mt-0.5" />
                            <p>{LECHON_NOTE}</p>
                          </div>
                        )}

                        {booking.special_requests && (
                          <div className="border-t border-gold/10 pt-2 mt-1">
                            <p className="text-xs font-semibold text-text-muted uppercase tracking-wide mb-1">
                              Client Notes
                            </p>
                            <p className="text-sm text-text-dark whitespace-pre-wrap">{booking.special_requests}</p>
                          </div>
                        )}
                      </Card>
                    )
                  })}
                </div>
              </div>
            ))
          )}
        </div>

        <aside className="lg:w-80 shrink-0 space-y-4 print:hidden">
          <Card title="Needs Attention" className="lg:sticky lg:top-24">
            {needsAttention.noMenuYet.length === 0 &&
            needsAttention.needsCaptain.length === 0 &&
            needsAttention.busyDays.length === 0 &&
            needsAttention.withBalanceDue.length === 0 ? (
              <EmptyState
                icon={ClipboardList}
                title="All clear"
                description="Nothing in this range needs attention right now."
              />
            ) : (
              <div className="space-y-5">
                {needsAttention.noMenuYet.length > 0 && (
                  <div>
                    <p className="text-xs font-semibold text-text-muted uppercase tracking-wide mb-2">No Menu Yet</p>
                    <ul className="space-y-1.5">
                      {needsAttention.noMenuYet.map(({ booking, daysLeft }) => (
                        <li key={booking.id}>
                          <button
                            type="button"
                            onClick={() => openBookingDrawer?.(booking.id)}
                            className="w-full flex items-center justify-between gap-2 text-left text-sm hover:text-wine transition-colors"
                          >
                            <span className="text-text-dark truncate">{booking.clients?.name ?? 'Unknown client'}</span>
                            <span className="text-xs text-text-muted shrink-0">
                              {daysLeft === 0 ? 'Today' : daysLeft === 1 ? '1 day left' : `${daysLeft} days left`}
                            </span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {needsAttention.needsCaptain.length > 0 && (
                  <div>
                    <p className="text-xs font-semibold text-text-muted uppercase tracking-wide mb-2">Needs Captain</p>
                    <ul className="space-y-1.5">
                      {needsAttention.needsCaptain.map((booking) => (
                        <li key={booking.id}>
                          <button
                            type="button"
                            onClick={() => openBookingDrawer?.(booking.id)}
                            className="w-full flex items-center justify-between gap-2 text-left text-sm hover:text-wine transition-colors"
                          >
                            <span className="text-text-dark truncate">{booking.clients?.name ?? 'Unknown client'}</span>
                            <span className="text-xs text-text-muted shrink-0">{formatDate(booking.event_date)}</span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {needsAttention.busyDays.length > 0 && (
                  <div>
                    <p className="text-xs font-semibold text-text-muted uppercase tracking-wide mb-2">Busy Days</p>
                    <ul className="space-y-1.5">
                      {needsAttention.busyDays.map(({ date, count, totalPax }) => (
                        <li key={date} className="flex items-center justify-between gap-2 text-sm">
                          <span className="text-text-dark">{formatDate(date)}</span>
                          <span className="text-xs text-text-muted shrink-0">
                            {count} events · {totalPax} pax
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {needsAttention.withBalanceDue.length > 0 && (
                  <div>
                    <p className="text-xs font-semibold text-text-muted uppercase tracking-wide mb-2">
                      With Balance Due (7 Days)
                    </p>
                    <ul className="space-y-1.5">
                      {needsAttention.withBalanceDue.map((booking) => (
                        <li key={booking.id}>
                          <button
                            type="button"
                            onClick={() => openBookingDrawer?.(booking.id)}
                            className="w-full flex items-center justify-between gap-2 text-left text-sm hover:text-wine transition-colors"
                          >
                            <span className="text-text-dark truncate">{booking.clients?.name ?? 'Unknown client'}</span>
                            <span className="text-xs font-medium text-danger shrink-0">
                              {formatDate(booking.event_date)}
                            </span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}
          </Card>
        </aside>
      </div>
    </div>
  )
}
