import { useEffect, useMemo, useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import {
  UtensilsCrossed,
  CalendarDays,
  Users,
  AlertCircle,
  AlertTriangle,
  Printer,
  ClipboardList,
  ChevronDown,
  ChevronRight,
} from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { useToast } from '../../hooks/useToast'
import { nowInManila } from '../../config/season'
import { cn, formatDate, getDaysUntil } from '../../lib/utils'
import Card from '../../components/ui/Card'
import Button from '../../components/ui/Button'
import StatCard from '../../components/ui/StatCard'
import Spinner from '../../components/ui/Spinner'
import EmptyState from '../../components/ui/EmptyState'
import ErrorBanner from '../../components/ui/ErrorBanner'
import PrintPortal from '../../components/documents/PrintPortal'
import KitchenSheetDocument from '../../components/documents/KitchenSheetDocument'
import PrepEventCard from '../../components/admin/prep/PrepEventCard'
import { getCombinedMenu, findDayConflicts, getTeamParts, getDispatchInfo } from '../../components/admin/prep/prepHelpers'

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

function manilaDateStr(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

function dateGroupId(dateStr) {
  return `prep-date-${dateStr}`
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
  const [dayFilter, setDayFilter] = useState(7)
  const [reloadKey, setReloadKey] = useState(0)
  const [expandedMenus, setExpandedMenus] = useState(() => new Set())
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
          'id, event_date, event_time, event_type, pax, venue, status, special_requests, lechon_chopping, freebies, captain_id, captain:staff(name), balance, services, clients(name), booking_menu_items(dish_name, category, status), event_assignments(staff_id, staff(name, role))'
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
  }, [showToast, reloadKey, todayStr])

  const filteredBookings = useMemo(() => {
    if (dayFilter === 'all') return bookings
    const cutoff = new Date(`${todayStr}T00:00:00`)
    cutoff.setDate(cutoff.getDate() + dayFilter)
    const cutoffStr = manilaDateStr(cutoff)
    return bookings.filter((b) => b.event_date <= cutoffStr)
  }, [bookings, dayFilter, todayStr])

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
    // Ordered by dispatch time (when food leaves the kitchen), not event
    // start — same relative order within a day since dispatch is always
    // event_time minus the same fixed lead, but this is the order prep
    // actually happens in, so it's the one worth being explicit about.
    for (const events of groups.values()) {
      events.sort((a, b) => (getDispatchInfo(a).time ?? '').localeCompare(getDispatchInfo(b).time ?? ''))
    }
    return Array.from(groups.entries())
  }, [filteredBookings])

  const needsAttention = useMemo(() => {
    const balanceDueCutoff = new Date(`${todayStr}T00:00:00`)
    balanceDueCutoff.setDate(balanceDueCutoff.getDate() + BALANCE_DUE_DAYS)
    const balanceDueCutoffStr = manilaDateStr(balanceDueCutoff)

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
  }, [filteredBookings, groupedByDate, todayStr])

  // Quick-jump chips for the next 7 days — scroll to that date's group
  // heading if it's currently rendered; never filters the list.
  const jumpChips = useMemo(() => {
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

  const handleJumpToDate = (dateStr) => {
    document.getElementById(dateGroupId(dateStr))?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  const toggleMenuExpanded = (dateStr) => {
    setExpandedMenus((prev) => {
      const next = new Set(prev)
      if (next.has(dateStr)) next.delete(dateStr)
      else next.add(dateStr)
      return next
    })
  }

  const handlePrintAllEvents = () => setPrintEvents(filteredBookings.map(buildPrintEvent))
  const handlePrintDay = (events) => setPrintEvents(events.map(buildPrintEvent))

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
        <Button
          variant="secondary"
          onClick={handlePrintAllEvents}
          disabled={filteredBookings.length === 0}
          className="print:hidden"
        >
          <Printer className="w-4 h-4" />
          Print all events
        </Button>
      </div>

      {loadError && <ErrorBanner message={loadError} onRetry={() => setReloadKey((k) => k + 1)} />}

      <div className="flex items-center gap-2 overflow-x-auto print:hidden">
        {jumpChips.map((chip) => (
          <button
            key={chip.dateStr}
            type="button"
            onClick={() => handleJumpToDate(chip.dateStr)}
            disabled={chip.count === 0}
            className={cn(
              'shrink-0 min-h-11 px-4 rounded-full text-sm font-medium border whitespace-nowrap transition-colors',
              chip.count > 0
                ? 'text-text-dark border-gold/30 hover:border-wine hover:text-wine'
                : 'text-text-muted/50 border-gold/10 cursor-not-allowed'
            )}
          >
            {chip.label} {chip.dayNum}
            {chip.count > 0 && <span className="ml-1.5 text-xs text-wine">({chip.count})</span>}
          </button>
        ))}
      </div>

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
            groupedByDate.map(([eventDate, events]) => {
              const combinedMenu = getCombinedMenu(events)
              const dayConflicts = findDayConflicts(events)
              const menuExpanded = expandedMenus.has(eventDate)

              return (
                <div key={eventDate} id={dateGroupId(eventDate)} className="space-y-3 scroll-mt-4">
                  <div className="flex items-center justify-between gap-3 flex-wrap">
                    <h2 className="font-heading text-sm font-semibold text-wine uppercase tracking-wide">
                      {formatDate(eventDate)}
                    </h2>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handlePrintDay(events)}
                      className="print:hidden"
                    >
                      <Printer className="w-4 h-4" />
                      Print this day
                    </Button>
                  </div>

                  {dayConflicts.map((c, i) => (
                    <div
                      key={i}
                      className="flex items-start gap-2 px-3 py-2.5 rounded-lg bg-admin-warn-bg text-admin-warn-ink text-sm"
                    >
                      <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                      <span>
                        <strong>{c.sharedNames.join(', ')}</strong> is assigned to both {c.a.clients?.name ?? 'an event'}
                        's and {c.b.clients?.name ?? 'another'}'s events, which overlap in time today.
                      </span>
                    </div>
                  ))}

                  {combinedMenu.length > 0 && (
                    <div className="print:hidden">
                      <button
                        type="button"
                        onClick={() => toggleMenuExpanded(eventDate)}
                        className="flex items-center gap-1.5 text-sm font-medium text-wine hover:underline"
                      >
                        {menuExpanded ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                        Combined menu — whole day
                      </button>
                      {menuExpanded && (
                        <Card className="mt-2">
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            {combinedMenu.map((group) => (
                              <div key={group.category}>
                                <p className="text-sm font-semibold text-wine mb-1">{group.category}</p>
                                <ul className="space-y-1 text-sm text-text-dark">
                                  {group.dishes.map((dish) => (
                                    <li key={dish.dishName}>
                                      <span className="font-medium">{dish.dishName}</span> — cook for ~{dish.totalPax}{' '}
                                      guests
                                      <span className="block text-xs text-text-muted">{dish.eventNames.join(', ')}</span>
                                    </li>
                                  ))}
                                </ul>
                              </div>
                            ))}
                          </div>
                        </Card>
                      )}
                    </div>
                  )}

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {events.map((booking) => (
                      <PrepEventCard
                        key={booking.id}
                        booking={booking}
                        onOpen={() => openBookingDrawer?.(booking.id)}
                        onPrint={() => setPrintEvents([buildPrintEvent(booking)])}
                      />
                    ))}
                  </div>
                </div>
              )
            })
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

      {printEvents && (
        <PrintPortal onDone={() => setPrintEvents(null)}>
          <KitchenSheetDocument events={printEvents} />
        </PrintPortal>
      )}
    </div>
  )
}
