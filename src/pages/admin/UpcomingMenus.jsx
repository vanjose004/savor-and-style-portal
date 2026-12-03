import { useEffect, useMemo, useState } from 'react'
import { UtensilsCrossed, CalendarDays, Users, AlertCircle, MapPin, Gift, Truck, Printer } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { useToast } from '../../hooks/useToast'
import { cn, formatDate, formatTime } from '../../lib/utils'
import { LECHON_NOTE } from '../../lib/constants'
import Card from '../../components/ui/Card'
import Button from '../../components/ui/Button'
import StatCard from '../../components/ui/StatCard'
import Spinner from '../../components/ui/Spinner'
import EmptyState from '../../components/ui/EmptyState'

const DAY_FILTERS = [
  { value: 7, label: '7 araw' },
  { value: 14, label: '14 araw' },
  { value: 30, label: '30 araw' },
  { value: 'all', label: 'Lahat' },
]

export default function UpcomingMenus() {
  const { showToast } = useToast()
  const [loading, setLoading] = useState(true)
  const [bookings, setBookings] = useState([])
  const [dayFilter, setDayFilter] = useState(7)

  useEffect(() => {
    let cancelled = false

    async function load() {
      setLoading(true)
      const todayStr = new Date().toISOString().slice(0, 10)

      const { data, error } = await supabase
        .from('bookings')
        .select(
          'id, event_date, event_time, pax, venue, status, special_requests, lechon_chopping, freebies, clients(name), booking_menu_items(dish_name, status)'
        )
        .in('status', ['confirmed', 'pending'])
        .gte('event_date', todayStr)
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
  }, [showToast])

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
      (b) => !(b.booking_menu_items ?? []).some((item) => item.status === 'confirmed')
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

  const dishSummary = useMemo(() => {
    const dishes = new Map()
    for (const booking of filteredBookings) {
      const confirmedDishes = (booking.booking_menu_items ?? []).filter((item) => item.status === 'confirmed')
      for (const item of confirmedDishes) {
        const entry = dishes.get(item.dish_name) ?? { name: item.dish_name, pax: 0, events: 0 }
        entry.pax += booking.pax ?? 0
        entry.events += 1
        dishes.set(item.dish_name, entry)
      }
    }
    return Array.from(dishes.values()).sort((a, b) => b.pax - a.pax)
  }, [filteredBookings])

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

      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        <StatCard icon={CalendarDays} label="Events" value={stats.eventCount} />
        <StatCard icon={Users} label="Total Pax" value={stats.totalPax} />
        <StatCard icon={AlertCircle} label="Walang Menu Pa" value={stats.withoutMenu} />
      </div>

      <div className="flex gap-2 print:hidden">
        {DAY_FILTERS.map((filter) => (
          <button
            key={filter.value}
            type="button"
            onClick={() => setDayFilter(filter.value)}
            className={cn(
              'px-4 py-1.5 rounded-full text-sm font-medium border transition-colors whitespace-nowrap',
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

                    return (
                      <Card key={booking.id} className="flex flex-col gap-3">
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

                        <div>
                          <p className="text-xs font-semibold text-text-muted uppercase tracking-wide mb-1">
                            Confirmed na Ulam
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
                              Bilin ng Client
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

        <aside className="lg:w-72 shrink-0">
          <Card title="Dish Summary" className="lg:sticky lg:top-24">
            {dishSummary.length === 0 ? (
              <p className="text-sm text-text-muted">No confirmed dishes in this range yet.</p>
            ) : (
              <ul className="divide-y divide-gold/10">
                {dishSummary.map((dish) => (
                  <li key={dish.name} className="py-2.5 flex items-start justify-between gap-3">
                    <span className="text-sm text-text-dark min-w-0">{dish.name}</span>
                    <span className="text-xs text-text-muted text-right whitespace-nowrap">
                      {dish.pax} pax · {dish.events} {dish.events === 1 ? 'event' : 'events'}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </aside>
      </div>
    </div>
  )
}
