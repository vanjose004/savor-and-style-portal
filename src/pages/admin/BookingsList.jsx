import { useEffect, useMemo, useState } from 'react'
import { Link, useOutletContext } from 'react-router-dom'
import { Plus, Pencil, Users, AlertTriangle, CalendarDays, Search, LayoutGrid, Table2 } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { useToast } from '../../hooks/useToast'
import { nowInManila } from '../../config/season'
import Snow from '../../components/season/Snow'
import Spinner from '../../components/ui/Spinner'
import EmptyState from '../../components/ui/EmptyState'
import ErrorBanner from '../../components/ui/ErrorBanner'
import { cn, formatCurrency, formatTime } from '../../lib/utils'
import BookingsTableView from './BookingsTableView'

// Strips accents/diacritics and lowercases, so search is both case- and
// accent-insensitive (e.g. "jose" matches "José").
function normalizeText(value) {
  return (value ?? '')
    .toString()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
}

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

// Every plausible way an admin might type this event's date, so a search
// token like "dec", "6", "12/6" or "2026-12-06" each independently match —
// combined (AND) with other typed words, this is what lets "dec 6" or
// "6 dec" narrow correctly without the two words needing to appear together
// as one phrase anywhere.
function buildDateTokens(dateStr) {
  if (!dateStr) return ''
  const [y, m, d] = dateStr.split('-').map(Number)
  if (!y || !m || !d) return ''
  const date = new Date(Date.UTC(y, m - 1, d))
  const monthLong = date.toLocaleString('en-US', { month: 'long', timeZone: 'UTC' })
  const monthShort = date.toLocaleString('en-US', { month: 'short', timeZone: 'UTC' })
  const mm = String(m).padStart(2, '0')
  const dd = String(d).padStart(2, '0')
  return [dateStr, `${m}/${d}`, `${mm}/${dd}`, `${m}/${d}/${y}`, `${mm}/${dd}/${y}`, monthLong, monthShort, d, dd, y].join(
    ' '
  )
}

// One normalized, space-joined blob per booking covering every field the
// search box should reach — phone appears both as typed (with dashes/spaces)
// and digits-only, so "0917-123" and "09171234567" both match the same
// stored "0917-123-4567" without needing to strip query tokens separately.
// The redesigned view only advertises "client or venue" search, but keeps
// matching every field the earlier search work already covered — a client
// typing a status, package tier, or date still finds what they're looking for.
function buildSearchHaystack(booking) {
  const client = booking.clients ?? {}
  const phoneRaw = client.phone ?? ''
  const phoneDigits = phoneRaw.replace(/\D/g, '')
  const statusLabel = booking.status ? booking.status.charAt(0).toUpperCase() + booking.status.slice(1) : ''
  const parts = [
    booking.booking_code,
    client.name,
    phoneRaw,
    phoneDigits,
    booking.event_type,
    booking.venue,
    booking.event_motif,
    booking.special_requests,
    booking.status,
    statusLabel,
    booking.package_tier,
    buildDateTokens(booking.event_date),
  ]
  return normalizeText(parts.filter(Boolean).join(' '))
}

// Wraps whichever parts of `text` match any current search word in <mark>.
function HighlightText({ text, tokens }) {
  const value = text == null ? '' : String(text)
  if (!value || !tokens || tokens.length === 0) return value
  const pattern = tokens.map(escapeRegExp).filter(Boolean).join('|')
  if (!pattern) return value
  const splitRegex = new RegExp(`(${pattern})`, 'gi')
  const testRegex = new RegExp(`^(?:${pattern})$`, 'i')
  const parts = value.split(splitRegex)
  return parts.map((part, i) =>
    part !== '' && testRegex.test(part) ? (
      <mark key={i} className="bg-client-gold/60 text-admin-ink rounded-sm">
        {part}
      </mark>
    ) : (
      part
    )
  )
}

const DONE_STATUSES = new Set(['completed', 'cancelled'])
// No end_time column exists on bookings — any event with no explicit end is
// treated as over 4 hours after its start, per spec.
const EVENT_DEFAULT_DURATION_MS = 4 * 60 * 60 * 1000

function getEventStart(booking) {
  if (!booking.event_date) return null
  return new Date(`${booking.event_date}T${booking.event_time ?? '00:00:00'}`)
}

function getEventEnd(booking) {
  const start = getEventStart(booking)
  return start ? new Date(start.getTime() + EVENT_DEFAULT_DURATION_MS) : null
}

function isBookingDone(booking, now) {
  if (DONE_STATUSES.has(booking.status)) return true
  const end = getEventEnd(booking)
  return end ? end <= now : false
}

function getDateTimeKey(booking) {
  return `${booking.event_date ?? ''} ${booking.event_time ?? '00:00'}`
}

const STATUS_PILLS = {
  pending: { label: 'Tentative', className: 'bg-admin-tentative-bg text-admin-tentative-ink' },
  confirmed: { label: 'Confirmed', className: 'bg-admin-primary-soft text-admin-primary-ink' },
  completed: { label: 'Done', className: 'bg-gray-200 text-gray-600' },
  cancelled: { label: 'Cancelled', className: 'bg-admin-warn-bg text-admin-warn-ink' },
}

function StatusPill({ status }) {
  const pill = STATUS_PILLS[status] ?? { label: status ?? '—', className: 'bg-gray-200 text-gray-600' }
  return (
    <span className={cn('inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium shrink-0', pill.className)}>
      {pill.label}
    </span>
  )
}

function getCountdownLabel(dateStr, now) {
  const eventMidnight = new Date(`${dateStr}T00:00:00`)
  const todayMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const diffDays = Math.round((eventMidnight - todayMidnight) / 86400000)
  if (diffDays === 0) return 'Ngayon'
  if (diffDays === 1) return 'Bukas'
  if (diffDays > 1) return `Sa ${diffDays} araw`
  return null
}

function formatDateHeading(dateStr) {
  return new Date(`${dateStr}T00:00:00`).toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  })
}

// Flags same-day bookings that share an assigned staff member across
// overlapping [start, end) windows. Skips entirely for bookings with no
// event_assignments data at all — nothing invented, nothing to warn about.
function findConflicts(dateBookings) {
  const withTeam = dateBookings.filter((b) => (b.event_assignments ?? []).length > 0)
  if (withTeam.length < 2) return []

  const conflicts = []
  for (let i = 0; i < withTeam.length; i++) {
    for (let j = i + 1; j < withTeam.length; j++) {
      const a = withTeam[i]
      const b = withTeam[j]
      const overlaps = getEventStart(a) < getEventEnd(b) && getEventStart(b) < getEventEnd(a)
      if (!overlaps) continue

      const aStaffIds = new Set((a.event_assignments ?? []).map((x) => x.staff_id))
      const shared = (b.event_assignments ?? []).filter((x) => aStaffIds.has(x.staff_id))
      if (shared.length > 0) {
        const names = shared.map((x) => x.staff?.name).filter(Boolean).join(', ') || 'A team member'
        conflicts.push({ a, b, names })
      }
    }
  }
  return conflicts
}

function NextEventCard({ booking, now, onOpen }) {
  const countdown = getCountdownLabel(booking.event_date, now)
  const teamCount = (booking.event_assignments ?? []).length

  return (
    <div className="relative overflow-hidden rounded-admin-lg bg-admin-primary text-white p-5">
      <Snow />
      <div className="relative flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-xs uppercase tracking-wide text-white/70 mb-1 font-medium">
            Next Event{countdown ? ` · ${countdown}` : ''}
          </p>
          <h2 className="font-admin-heading text-xl font-bold truncate">
            {booking.clients?.name ?? 'Client'} — {booking.event_type}
          </h2>
          <p className="text-sm text-white/80 mt-1">
            {formatDateHeading(booking.event_date)} · {booking.event_time ? formatTime(booking.event_time) : 'Time TBA'} ·{' '}
            {booking.venue || 'Venue TBA'}
          </p>
          <div className="flex flex-wrap items-center gap-3 mt-2 text-sm text-white/80">
            <span>{booking.pax ?? '—'} pax</span>
            <StatusPill status={booking.status} />
            {teamCount > 0 && (
              <span className="inline-flex items-center gap-1">
                <Users className="w-3.5 h-3.5" /> {teamCount} assigned
              </span>
            )}
          </div>
        </div>
        <button
          type="button"
          onClick={onOpen}
          className="shrink-0 min-h-11 px-4 rounded-admin-md bg-white text-admin-primary-ink text-sm font-semibold hover:bg-white/90 transition-colors"
        >
          Open booking
        </button>
      </div>
    </div>
  )
}

function BookingRow({ booking, tokens, onOpen }) {
  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onOpen}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          onOpen()
        }
      }}
      className="w-full flex items-center gap-3 rounded-admin-md bg-admin-surface border border-admin-line px-4 py-2.5 min-h-11 cursor-pointer hover:border-admin-primary/40 transition-colors"
    >
      <div className="w-16 shrink-0 text-sm font-medium text-admin-ink">
        {booking.event_time ? formatTime(booking.event_time) : 'TBA'}
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium text-admin-ink truncate">
          <HighlightText text={booking.clients?.name ?? 'Client'} tokens={tokens} /> — {booking.event_type}
        </p>
        <p className="text-xs text-admin-muted truncate">
          <HighlightText text={booking.venue || 'Venue TBA'} tokens={tokens} /> · {booking.pax ?? '—'} pax
        </p>
      </div>
      {(booking.event_assignments ?? []).length > 0 && (
        <span className="hidden sm:inline-flex items-center gap-1 text-xs text-admin-muted shrink-0">
          <Users className="w-3.5 h-3.5" /> {booking.event_assignments.length}
        </span>
      )}
      <StatusPill status={booking.status} />
      <Link
        to={`/admin/bookings/${booking.id}/edit`}
        onClick={(e) => e.stopPropagation()}
        aria-label="Edit booking"
        className="shrink-0 inline-flex items-center justify-center w-11 h-11 rounded-admin-sm text-admin-muted hover:text-admin-primary hover:bg-admin-primary-soft transition-colors"
      >
        <Pencil className="w-4 h-4" />
      </Link>
    </div>
  )
}

export default function BookingsList() {
  const { showToast } = useToast()
  const { openBookingDrawer, bookingsRefreshKey } = useOutletContext() ?? {}
  const [bookings, setBookings] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(null)
  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')
  const [activeTab, setActiveTab] = useState('upcoming')
  const [viewMode, setViewMode] = useState('card')
  const [attentionFilter, setAttentionFilter] = useState(null)

  useEffect(() => {
    const timeout = setTimeout(() => setSearch(searchInput.trim()), 250)
    return () => clearTimeout(timeout)
  }, [searchInput])

  const load = async () => {
    setLoading(true)
    setLoadError(null)
    const { data, error } = await supabase
      .from('bookings')
      .select(
        'id, booking_code, event_date, event_time, buffet_time, event_type, event_motif, venue, pax, status, services, special_requests, package_tier, total_amount, balance, captain_id, captain:staff(name), clients(name, phone), booking_menu_items(dish_name, status), event_assignments(staff_id, staff:staff(name))'
      )
      .order('event_date', { ascending: true })

    if (error) {
      showToast(error.message, 'error')
      setLoadError(error.message)
      setBookings([])
    } else {
      setBookings(data ?? [])
    }
    setLoading(false)
  }

  useEffect(() => {
    load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bookingsRefreshKey])

  const now = nowInManila()

  // Raw (case-preserved) typed words for highlighting; normalized tokens for
  // actual accent/case-insensitive matching.
  const rawSearchTokens = useMemo(() => search.split(/\s+/).filter(Boolean), [search])
  const searchTokens = useMemo(() => normalizeText(search).split(/\s+/).filter(Boolean), [search])

  const searchIndex = useMemo(() => {
    const map = new Map()
    for (const b of bookings) map.set(b.id, buildSearchHaystack(b))
    return map
  }, [bookings])

  const searchMatches = useMemo(() => {
    if (searchTokens.length === 0) return bookings
    return bookings.filter((b) => {
      const haystack = searchIndex.get(b.id) ?? ''
      return searchTokens.every((token) => haystack.includes(token))
    })
  }, [bookings, searchTokens, searchIndex])

  const upcomingRows = useMemo(() => searchMatches.filter((b) => !isBookingDone(b, now)), [searchMatches, now])
  const pastRows = useMemo(() => searchMatches.filter((b) => isBookingDone(b, now)), [searchMatches, now])
  const tabRows = activeTab === 'upcoming' ? upcomingRows : activeTab === 'past' ? pastRows : searchMatches

  // "Needs attention" counts — all scoped to upcoming events specifically,
  // since this is meant as an operational "what needs doing soon" signal,
  // not a historical one.
  const needsTeamCount = useMemo(
    () => upcomingRows.filter((b) => (b.event_assignments ?? []).length === 0).length,
    [upcomingRows]
  )
  const pendingCount = useMemo(() => upcomingRows.filter((b) => b.status === 'pending').length, [upcomingRows])
  const unpaidBalance = useMemo(
    () => upcomingRows.reduce((sum, b) => sum + (Number(b.balance) > 0 ? Number(b.balance) : 0), 0),
    [upcomingRows]
  )

  const attentionFilteredTabRows = useMemo(() => {
    if (!attentionFilter) return tabRows
    if (attentionFilter === 'team') return tabRows.filter((b) => (b.event_assignments ?? []).length === 0)
    if (attentionFilter === 'pending') return tabRows.filter((b) => b.status === 'pending')
    if (attentionFilter === 'balance') return tabRows.filter((b) => Number(b.balance) > 0)
    return tabRows
  }, [tabRows, attentionFilter])

  const sortedTabRows = useMemo(() => {
    const dir = activeTab === 'past' ? -1 : 1
    return [...attentionFilteredTabRows].sort((a, b) => {
      const ka = getDateTimeKey(a)
      const kb = getDateTimeKey(b)
      return ka < kb ? -dir : ka > kb ? dir : 0
    })
  }, [attentionFilteredTabRows, activeTab])

  const nextEvent = useMemo(() => {
    if (upcomingRows.length === 0) return null
    return [...upcomingRows].sort((a, b) => getDateTimeKey(a).localeCompare(getDateTimeKey(b)))[0]
  }, [upcomingRows])

  const groupedRows = useMemo(() => {
    const groups = []
    let currentKey = null
    for (const b of sortedTabRows) {
      if (b.event_date !== currentKey) {
        currentKey = b.event_date
        groups.push({ date: currentKey, bookings: [] })
      }
      groups[groups.length - 1].bookings.push(b)
    }
    return groups
  }, [sortedTabRows])

  const TABS = [
    { key: 'upcoming', label: 'Upcoming', count: upcomingRows.length },
    { key: 'past', label: 'Past', count: pastRows.length },
    { key: 'all', label: 'All', count: searchMatches.length },
  ]

  const handleTabClick = (key) => {
    setAttentionFilter(null)
    setActiveTab(key)
  }

  const handleAttentionClick = (key) => {
    setActiveTab('upcoming')
    setAttentionFilter((prev) => (prev === key ? null : key))
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <h1 className="font-admin-heading text-2xl font-bold text-admin-ink">Bookings</h1>
        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-admin-md border border-admin-line p-0.5 bg-admin-surface">
            <button
              type="button"
              onClick={() => setViewMode('card')}
              aria-label="Card view"
              className={cn(
                'inline-flex items-center gap-1.5 min-h-10 px-3 rounded-admin-sm text-sm font-medium transition-colors',
                viewMode === 'card' ? 'bg-admin-primary text-white' : 'text-admin-muted hover:text-admin-ink'
              )}
            >
              <LayoutGrid className="w-4 h-4" />
              Card
            </button>
            <button
              type="button"
              onClick={() => setViewMode('table')}
              aria-label="Table view"
              className={cn(
                'inline-flex items-center gap-1.5 min-h-10 px-3 rounded-admin-sm text-sm font-medium transition-colors',
                viewMode === 'table' ? 'bg-admin-primary text-white' : 'text-admin-muted hover:text-admin-ink'
              )}
            >
              <Table2 className="w-4 h-4" />
              Table
            </button>
          </div>
          <Link
            to="/admin/bookings/new"
            className="inline-flex items-center justify-center gap-2 min-h-11 px-4 rounded-admin-md bg-admin-primary text-white text-sm font-semibold hover:bg-admin-primary-ink transition-colors"
          >
            <Plus className="w-4 h-4" />
            New booking
          </Link>
        </div>
      </div>

      {loadError && <ErrorBanner message={loadError} onRetry={load} />}

      {viewMode === 'table' ? (
        <BookingsTableView
          bookings={bookings}
          loading={loading}
          loadError={loadError}
          onReload={load}
          openBookingDrawer={openBookingDrawer}
        />
      ) : loading ? (
        <div className="flex items-center justify-center py-24">
          <Spinner className="w-8 h-8" />
        </div>
      ) : (
        <>
          {nextEvent && (
            <NextEventCard booking={nextEvent} now={now} onOpen={() => openBookingDrawer?.(nextEvent.id)} />
          )}

          {(needsTeamCount > 0 || pendingCount > 0 || unpaidBalance > 0) && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {needsTeamCount > 0 && (
                <button
                  type="button"
                  onClick={() => handleAttentionClick('team')}
                  className={cn(
                    'text-left rounded-admin-md border p-3 transition-colors min-h-11',
                    attentionFilter === 'team'
                      ? 'border-admin-primary bg-admin-primary-soft'
                      : 'border-admin-line bg-admin-surface hover:border-admin-primary/40'
                  )}
                >
                  <p className="text-xl font-bold text-admin-ink">{needsTeamCount}</p>
                  <p className="text-xs text-admin-muted">
                    upcoming event{needsTeamCount === 1 ? '' : 's'} with no team assigned
                  </p>
                </button>
              )}
              {pendingCount > 0 && (
                <button
                  type="button"
                  onClick={() => handleAttentionClick('pending')}
                  className={cn(
                    'text-left rounded-admin-md border p-3 transition-colors min-h-11',
                    attentionFilter === 'pending'
                      ? 'border-admin-primary bg-admin-primary-soft'
                      : 'border-admin-line bg-admin-surface hover:border-admin-primary/40'
                  )}
                >
                  <p className="text-xl font-bold text-admin-ink">{pendingCount}</p>
                  <p className="text-xs text-admin-muted">
                    upcoming booking{pendingCount === 1 ? '' : 's'} still pending / unconfirmed
                  </p>
                </button>
              )}
              {unpaidBalance > 0 && (
                <button
                  type="button"
                  onClick={() => handleAttentionClick('balance')}
                  className={cn(
                    'text-left rounded-admin-md border p-3 transition-colors min-h-11',
                    attentionFilter === 'balance'
                      ? 'border-admin-primary bg-admin-primary-soft'
                      : 'border-admin-line bg-admin-surface hover:border-admin-primary/40'
                  )}
                >
                  <p className="text-xl font-bold text-admin-ink">{formatCurrency(unpaidBalance)}</p>
                  <p className="text-xs text-admin-muted">unpaid balance across upcoming events</p>
                </button>
              )}
            </div>
          )}

          <div className="flex items-center gap-5 border-b border-admin-line overflow-x-auto">
            {TABS.map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => handleTabClick(tab.key)}
                className={cn(
                  'min-h-11 px-1 pb-2 -mb-px border-b-2 text-sm font-medium whitespace-nowrap transition-colors',
                  activeTab === tab.key
                    ? 'border-admin-primary text-admin-primary-ink'
                    : 'border-transparent text-admin-muted hover:text-admin-ink'
                )}
              >
                {tab.label} <span className="text-xs opacity-70">({tab.count})</span>
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-80">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-admin-muted pointer-events-none" />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search by client or venue…"
              aria-label="Search bookings by client or venue"
              className="w-full min-h-11 pl-9 pr-3 rounded-admin-md border border-admin-line bg-admin-surface text-sm text-admin-ink placeholder:text-admin-muted focus:outline-none focus:ring-2 focus:ring-admin-primary/30 focus:border-admin-primary"
            />
          </div>

          {groupedRows.length === 0 ? (
            <EmptyState
              icon={CalendarDays}
              title="No bookings found"
              description={search ? 'Try a different search.' : 'Walang booking dito sa tab na ito.'}
            />
          ) : (
            <div className="space-y-6">
              {groupedRows.map((group) => {
                const conflicts = findConflicts(group.bookings)
                return (
                  <div key={group.date}>
                    <h2 className="text-sm font-semibold text-admin-muted mb-2">
                      {formatDateHeading(group.date)} · {group.bookings.length} event
                      {group.bookings.length === 1 ? '' : 's'}
                    </h2>
                    {conflicts.map((c, i) => (
                      <div
                        key={i}
                        className="mb-2 flex items-start gap-2 rounded-admin-sm bg-admin-warn-bg text-admin-warn-ink px-3 py-2 text-sm"
                      >
                        <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                        <span>
                          {c.names} is assigned to both {c.a.clients?.name ?? 'a booking'}'s and{' '}
                          {c.b.clients?.name ?? 'another booking'}'s events, which overlap in time today.
                        </span>
                      </div>
                    ))}
                    <div className="space-y-2">
                      {group.bookings.map((booking) => (
                        <BookingRow
                          key={booking.id}
                          booking={booking}
                          tokens={rawSearchTokens}
                          onOpen={() => openBookingDrawer?.(booking.id)}
                        />
                      ))}
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </>
      )}
    </div>
  )
}
