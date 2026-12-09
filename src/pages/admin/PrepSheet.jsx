import { useEffect, useMemo, useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import { UtensilsCrossed, CalendarDays, Users, Clock, Printer, Copy, AlertTriangle } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { useToast } from '../../hooks/useToast'
import { nowInManila } from '../../config/season'
import { cn, formatDate, formatTime } from '../../lib/utils'
import Card from '../../components/ui/Card'
import Button from '../../components/ui/Button'
import StatCard from '../../components/ui/StatCard'
import Spinner from '../../components/ui/Spinner'
import EmptyState from '../../components/ui/EmptyState'
import ErrorBanner from '../../components/ui/ErrorBanner'
import PrintPortal from '../../components/documents/PrintPortal'
import KitchenSheetDocument from '../../components/documents/KitchenSheetDocument'
import PrepEventCard from '../../components/admin/prep/PrepEventCard'
import { getCombinedMenu, findDayConflicts, buildCopySummaryText, getTeamParts } from '../../components/admin/prep/prepHelpers'

// Manila wall-clock date as YYYY-MM-DD — read back with local getters (never
// .toISOString(), which would shift the date for anyone not in +08:00).
function manilaDateStr(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

function buildPrintEvent(booking) {
  return {
    booking,
    menuItems: (booking.booking_menu_items ?? []).filter((item) => item.status === 'confirmed'),
    team: getTeamParts(booking),
  }
}

export default function PrepSheet() {
  const { showToast } = useToast()
  const { openBookingDrawer } = useOutletContext() ?? {}
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(null)
  const [bookings, setBookings] = useState([])
  const [reloadKey, setReloadKey] = useState(0)
  const [selectedDate, setSelectedDate] = useState(null)
  const [readyState, setReadyState] = useState({})
  const [printEvents, setPrintEvents] = useState(null)

  const todayStr = useMemo(() => manilaDateStr(nowInManila()), [])

  useEffect(() => {
    let cancelled = false

    async function load() {
      setLoading(true)
      setLoadError(null)

      const { data, error } = await supabase
        .from('bookings')
        .select(
          'id, event_date, event_time, event_type, pax, venue, status, special_requests, lechon_chopping, freebies, captain_id, captain:staff(name), services, clients(name), booking_menu_items(dish_name, category, status), event_assignments(staff_id, staff(name, role))'
        )
        .in('status', ['confirmed', 'pending'])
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

  // Defaults to today, or the nearest upcoming event if nothing's booked
  // today — only runs once per data load, so it never fights a date the
  // admin already picked by hand.
  useEffect(() => {
    if (loading || selectedDate !== null) return
    const hasToday = bookings.some((b) => b.event_date === todayStr)
    if (hasToday) {
      setSelectedDate(todayStr)
      return
    }
    const nextUpcoming = bookings
      .filter((b) => b.event_date >= todayStr)
      .sort((a, b) => a.event_date.localeCompare(b.event_date))[0]
    setSelectedDate(nextUpcoming?.event_date ?? todayStr)
  }, [loading, bookings, todayStr, selectedDate])

  const dateChips = useMemo(() => {
    const chips = []
    for (let i = 0; i < 7; i++) {
      const d = new Date(`${todayStr}T00:00:00`)
      d.setDate(d.getDate() + i)
      const dateStr = manilaDateStr(d)
      const label = i === 0 ? 'Today' : i === 1 ? 'Tomorrow' : d.toLocaleDateString('en-US', { weekday: 'short' })
      chips.push({ dateStr, label, dayNum: d.getDate(), count: bookings.filter((b) => b.event_date === dateStr).length })
    }
    return chips
  }, [todayStr, bookings])

  const eventsForDate = useMemo(() => {
    if (!selectedDate) return []
    return bookings
      .filter((b) => b.event_date === selectedDate)
      .sort((a, b) => (a.event_time ?? '').localeCompare(b.event_time ?? ''))
  }, [bookings, selectedDate])

  const combinedMenu = useMemo(() => getCombinedMenu(eventsForDate), [eventsForDate])
  const conflicts = useMemo(() => findDayConflicts(eventsForDate), [eventsForDate])

  const stats = useMemo(() => {
    const totalPax = eventsForDate.reduce((sum, b) => sum + (Number(b.pax) || 0), 0)
    const firstTime = eventsForDate.reduce((earliest, b) => {
      if (!b.event_time) return earliest
      return !earliest || b.event_time < earliest ? b.event_time : earliest
    }, null)
    return { eventCount: eventsForDate.length, totalPax, firstTime }
  }, [eventsForDate])

  const toggleReady = (bookingId, dishName) => {
    setReadyState((prev) => {
      const current = new Set(prev[bookingId] ?? [])
      if (current.has(dishName)) current.delete(dishName)
      else current.add(dishName)
      return { ...prev, [bookingId]: current }
    })
  }

  const handleCopySummary = async () => {
    const text = buildCopySummaryText({ dateStr: selectedDate, events: eventsForDate, combinedMenu, conflicts })
    try {
      await navigator.clipboard.writeText(text)
      showToast('Summary copied.')
    } catch {
      showToast('Could not copy — clipboard access was blocked.', 'error')
    }
  }

  if (loading && bookings.length === 0) {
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
          <h1 className="font-heading text-2xl font-bold text-wine">Prep Sheet</h1>
          <p className="text-sm text-text-muted mt-1">
            Pick a date to see everything your team needs to prep for that day's events.
          </p>
        </div>
        <div className="flex items-center gap-2 print:hidden">
          <Button variant="secondary" size="sm" onClick={handleCopySummary}>
            <Copy className="w-4 h-4" />
            Copy summary
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => setPrintEvents(eventsForDate.map(buildPrintEvent))}
            disabled={eventsForDate.length === 0}
          >
            <Printer className="w-4 h-4" />
            Print all events
          </Button>
        </div>
      </div>

      {loadError && <ErrorBanner message={loadError} onRetry={() => setReloadKey((k) => k + 1)} />}

      <div className="flex items-center gap-2 overflow-x-auto print:hidden">
        {dateChips.map((chip) => (
          <button
            key={chip.dateStr}
            type="button"
            onClick={() => setSelectedDate(chip.dateStr)}
            className={cn(
              'shrink-0 min-h-11 px-4 rounded-full text-sm font-medium border transition-colors whitespace-nowrap relative',
              selectedDate === chip.dateStr ? 'text-white border-wine' : 'text-text-muted border-gold/30'
            )}
            style={selectedDate === chip.dateStr ? { backgroundColor: '#6B1A1A' } : undefined}
          >
            {chip.label} {chip.dayNum}
            {chip.count > 0 && (
              <span
                className={cn(
                  'ml-1.5 inline-flex items-center justify-center w-4 h-4 rounded-full text-[10px]',
                  selectedDate === chip.dateStr ? 'bg-white/25 text-white' : 'bg-wine/10 text-wine'
                )}
              >
                {chip.count}
              </span>
            )}
          </button>
        ))}
        <input
          type="date"
          value={selectedDate ?? ''}
          onChange={(e) => setSelectedDate(e.target.value)}
          className="shrink-0 min-h-11 px-3 rounded-full text-sm border border-gold/30 text-text-dark"
        />
      </div>

      <h2 className="font-heading text-sm font-semibold text-wine uppercase tracking-wide">
        {selectedDate ? formatDate(selectedDate) : ''}
      </h2>

      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        <StatCard icon={CalendarDays} label="Events" value={stats.eventCount} />
        <StatCard icon={Users} label="Total Guests" value={stats.totalPax} />
        <StatCard icon={Clock} label="First Event" value={stats.firstTime ? formatTime(stats.firstTime) : '—'} />
      </div>

      {conflicts.length > 0 && (
        <div className="space-y-2">
          {conflicts.map((c, i) => (
            <div
              key={i}
              className="flex items-start gap-2 px-3 py-2.5 rounded-lg bg-admin-warn-bg text-admin-warn-ink text-sm"
            >
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>
                {c.a.clients?.name ?? 'An event'} and {c.b.clients?.name ?? 'another event'} overlap in time today
                {c.sharedNames.length > 0 && <> — <strong>{c.sharedNames.join(', ')}</strong> is assigned to both</>}.
              </span>
            </div>
          ))}
        </div>
      )}

      {eventsForDate.length === 0 ? (
        <EmptyState
          icon={UtensilsCrossed}
          title="No events this day"
          description="Pick another date to see its prep sheet."
        />
      ) : (
        <>
          <Card title="Combined Menu — Whole Day">
            {combinedMenu.length === 0 ? (
              <p className="text-sm text-text-muted italic">No confirmed dishes for this day yet.</p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {combinedMenu.map((group) => (
                  <div key={group.category}>
                    <p className="text-sm font-semibold text-wine mb-1">{group.category}</p>
                    <ul className="space-y-1 text-sm text-text-dark">
                      {group.dishes.map((dish) => (
                        <li key={dish.dishName}>
                          <span className="font-medium">{dish.dishName}</span> — cook for ~{dish.totalPax} guests
                          <span className="block text-xs text-text-muted">{dish.eventNames.join(', ')}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            )}
          </Card>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {eventsForDate.map((booking) => (
              <PrepEventCard
                key={booking.id}
                booking={booking}
                readyDishes={readyState[booking.id] ?? new Set()}
                onToggleReady={(dishName) => toggleReady(booking.id, dishName)}
                onOpen={() => openBookingDrawer?.(booking.id)}
                onPrint={() => setPrintEvents([buildPrintEvent(booking)])}
              />
            ))}
          </div>
        </>
      )}

      {printEvents && (
        <PrintPortal onDone={() => setPrintEvents(null)}>
          <KitchenSheetDocument events={printEvents} />
        </PrintPortal>
      )}
    </div>
  )
}
