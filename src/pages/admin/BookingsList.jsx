import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useOutletContext } from 'react-router-dom'
import {
  Plus,
  Pencil,
  Trash2,
  CalendarDays,
  Columns3,
  FileSpreadsheet,
  ChevronUp,
  ChevronDown,
  ChevronsUpDown,
  X,
  Tags,
} from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { useToast } from '../../hooks/useToast'
import Button from '../../components/ui/Button'
import Input from '../../components/ui/Input'
import Select from '../../components/ui/Select'
import Modal from '../../components/ui/Modal'
import Badge from '../../components/ui/Badge'
import StatusBadge from '../../components/ui/StatusBadge'
import Spinner from '../../components/ui/Spinner'
import EmptyState from '../../components/ui/EmptyState'
import ErrorBanner from '../../components/ui/ErrorBanner'
import { BOOKING_STATUSES, EVENT_TYPES, PACKAGE_TIERS, SERVICE_TYPES, SERVICE_TYPE_LABELS } from '../../lib/constants'
import { cn, formatCurrency, formatDate, formatTime, getPaymentProgress, getMonthBounds, getWeekBounds } from '../../lib/utils'

const STATUS_OPTIONS = BOOKING_STATUSES.map((s) => ({ value: s, label: s.charAt(0).toUpperCase() + s.slice(1) }))
const SERVICE_OPTIONS = SERVICE_TYPES.map((value) => ({ value, label: SERVICE_TYPE_LABELS[value] }))
const PACKAGE_TIER_OPTIONS = PACKAGE_TIERS
const PAYMENT_STATUS_OPTIONS = [
  { value: 'paid', label: 'Fully Paid' },
  { value: 'balance', label: 'Has Balance' },
]
const SERVICE_BADGE_COLOR = { catering: 'wine', styling: 'gold', rentals: 'blue' }
const COLUMNS_STORAGE_KEY = 'admin:bookings-table-columns'
const MOBILE_DEFAULT_KEYS = ['client', 'event_date', 'pax', 'status', 'balance']

function hasCatering(booking) {
  return (booking.services ?? ['catering']).includes('catering')
}

function getConfirmedDishes(booking) {
  return (booking.booking_menu_items ?? []).filter((item) => item.status === 'confirmed').map((item) => item.dish_name)
}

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

// Wraps whichever parts of `text` match any current search word in <mark>,
// so a match is visible right in the table, not just implied by the row
// being present at all. Uses the raw (pre-normalize) typed words with a
// case-insensitive regex — good enough for highlighting purposes even though
// the underlying filter match is accent-insensitive too.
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
      <mark key={i} className="bg-gold/50 text-text-dark rounded-sm">
        {part}
      </mark>
    ) : (
      part
    )
  )
}

// Client first, not Event Date — the mobile layout freezes this column
// while the rest of the table scrolls horizontally underneath it, so it
// needs to actually be the leftmost column, not just conceptually "the
// important one."
const COLUMNS = [
  {
    key: 'client',
    label: 'Client',
    value: (b) => b.clients?.name ?? '',
    render: (b, ctx) => (b.clients?.name ? <HighlightText text={b.clients.name} tokens={ctx?.searchTokens} /> : '—'),
  },
  {
    key: 'event_date',
    label: 'Event Date',
    value: (b) => b.event_date ?? '',
    render: (b) => formatDate(b.event_date),
  },
  {
    key: 'event_type',
    label: 'Type',
    value: (b) => b.event_type ?? '',
    render: (b, ctx) => (b.event_type ? <HighlightText text={b.event_type} tokens={ctx?.searchTokens} /> : '—'),
  },
  {
    key: 'services',
    label: 'Services',
    value: (b) => (b.services ?? ['catering']).length,
    exportValue: (b) => (b.services ?? ['catering']).map((s) => SERVICE_TYPE_LABELS[s] ?? s).join(', '),
    render: (b) => (
      <div className="flex flex-wrap gap-1">
        {(b.services ?? ['catering']).map((service) => (
          <Badge key={service} color={SERVICE_BADGE_COLOR[service] ?? 'default'} className="text-[10px] px-1.5 py-0.5">
            {SERVICE_TYPE_LABELS[service] ?? service}
          </Badge>
        ))}
      </div>
    ),
  },
  {
    key: 'pax',
    label: 'Pax',
    align: 'right',
    value: (b) => b.pax ?? 0,
    render: (b) => b.pax ?? '—',
  },
  {
    key: 'event_time',
    label: 'Event Start',
    value: (b) => b.event_time ?? '',
    render: (b) => (b.event_time ? formatTime(b.event_time) : '—'),
  },
  {
    key: 'buffet_time',
    label: 'Buffet Ready',
    value: (b) => b.buffet_time ?? '',
    render: (b) => (hasCatering(b) && b.buffet_time ? formatTime(b.buffet_time) : '—'),
  },
  {
    key: 'event_motif',
    label: 'Motif',
    value: (b) => b.event_motif ?? '',
    render: (b, ctx) => (b.event_motif ? <HighlightText text={b.event_motif} tokens={ctx?.searchTokens} /> : '—'),
  },
  {
    key: 'venue',
    label: 'Venue',
    value: (b) => b.venue ?? '',
    render: (b, ctx) => (b.venue ? <HighlightText text={b.venue} tokens={ctx?.searchTokens} /> : '—'),
  },
  {
    key: 'menu',
    label: 'Menu',
    value: (b) => getConfirmedDishes(b).length,
    exportValue: (b) => (hasCatering(b) ? getConfirmedDishes(b).join(', ') || 'No menu yet' : 'N/A'),
    render: (b) => {
      if (!hasCatering(b)) return <span className="text-text-muted">—</span>
      const dishes = getConfirmedDishes(b)
      if (dishes.length === 0) return <span className="italic text-text-muted">No menu yet</span>
      return <span title={dishes.join(', ')}>{dishes.join(', ')}</span>
    },
  },
  {
    key: 'captain',
    label: 'Captain',
    value: (b) => b.captain?.name ?? '',
    render: (b) => b.captain?.name ?? <span className="italic text-text-muted">Unassigned</span>,
  },
  {
    key: 'total',
    label: 'Total',
    align: 'right',
    value: (b) => Number(b.total_amount) || 0,
    exportValue: (b) => Number(b.total_amount) || 0,
    render: (b) => formatCurrency(b.total_amount),
  },
  {
    key: 'paid',
    label: 'Paid',
    align: 'right',
    value: (b) => getPaymentProgress(b.total_amount, b.balance).paid,
    exportValue: (b) => getPaymentProgress(b.total_amount, b.balance).paid,
    render: (b) => formatCurrency(getPaymentProgress(b.total_amount, b.balance).paid),
  },
  {
    key: 'balance',
    label: 'Balance',
    align: 'right',
    value: (b) => Number(b.balance) || 0,
    exportValue: (b) => Number(b.balance) || 0,
    render: (b) => formatCurrency(b.balance),
  },
  {
    key: 'status',
    label: 'Status',
    value: (b) => b.status ?? '',
    exportValue: (b) => (b.status ? b.status.charAt(0).toUpperCase() + b.status.slice(1) : ''),
    render: (b) => <StatusBadge status={b.status} />,
  },
]

const DEFAULT_VISIBLE_KEYS = COLUMNS.map((c) => c.key)

function loadVisibleColumns() {
  try {
    const stored = JSON.parse(localStorage.getItem(COLUMNS_STORAGE_KEY))
    if (Array.isArray(stored) && stored.length > 0) return stored.filter((k) => DEFAULT_VISIBLE_KEYS.includes(k))
  } catch {
    // ignore malformed/missing localStorage value — fall through to default
  }
  if (typeof window !== 'undefined' && window.innerWidth < 640) return MOBILE_DEFAULT_KEYS
  return DEFAULT_VISIBLE_KEYS
}

function ColumnToggle({ visibleKeys, onToggle }) {
  const [open, setOpen] = useState(false)
  const ref = useRef(null)

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false)
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  return (
    <div ref={ref} className="relative">
      <Button variant="secondary" size="sm" onClick={() => setOpen((prev) => !prev)}>
        <Columns3 className="w-4 h-4" />
        Columns
      </Button>
      {open && (
        <div className="absolute right-0 top-full mt-2 z-50 w-56 bg-warm-white rounded-xl border border-gold/20 shadow-lg p-2 max-h-80 overflow-y-auto">
          {COLUMNS.map((col) => (
            <label
              key={col.key}
              className="flex items-center gap-2 px-2 py-1.5 rounded-lg text-sm text-text-dark hover:bg-cream cursor-pointer min-h-11"
            >
              <input
                type="checkbox"
                className="rounded border-gold/40 text-wine focus:ring-2 focus:ring-wine/30"
                checked={visibleKeys.includes(col.key)}
                onChange={() => onToggle(col.key)}
              />
              {col.label}
            </label>
          ))}
        </div>
      )}
    </div>
  )
}

function BulkEditServicesModal({ open, onClose, onApply, applying, count }) {
  const [services, setServices] = useState([])

  useEffect(() => {
    if (open) setServices([])
  }, [open])

  const handleToggle = (type) => {
    setServices((prev) => (prev.includes(type) ? prev.filter((t) => t !== type) : [...prev, type]))
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Bulk Edit Services"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={applying}>
            Cancel
          </Button>
          <Button onClick={() => onApply(services)} disabled={services.length === 0 || applying}>
            {applying ? 'Applying…' : `Apply to ${count} booking${count === 1 ? '' : 's'}`}
          </Button>
        </>
      }
    >
      <p className="text-sm text-text-muted mb-3">
        This replaces the services on all selected bookings with the ones checked below.
      </p>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
        {SERVICE_TYPES.map((type) => (
          <label key={type} className="flex items-center gap-2 text-sm font-medium text-text-dark min-h-11">
            <input
              type="checkbox"
              className="rounded border-gold/40 text-wine focus:ring-2 focus:ring-wine/30"
              checked={services.includes(type)}
              onChange={() => handleToggle(type)}
            />
            {SERVICE_TYPE_LABELS[type]}
          </label>
        ))}
      </div>
    </Modal>
  )
}

const SAVED_VIEWS = [
  { key: 'upcoming', label: 'Upcoming' },
  { key: 'today', label: 'Today' },
  { key: 'thisWeek', label: 'This Week' },
  { key: 'thisMonth', label: 'This Month' },
  { key: 'next30', label: 'Next 30 Days' },
  { key: 'hasBalance', label: 'With Balance' },
  { key: 'noMenu', label: 'Needs Menu' },
  { key: 'noCaptain', label: 'Needs Captain' },
  { key: 'past', label: 'Past' },
]

function getSavedViewDateRange(view) {
  const todayStr = new Date().toISOString().slice(0, 10)
  if (view === 'today') return { start: todayStr, end: todayStr }
  if (view === 'thisWeek') return getWeekBounds()
  if (view === 'thisMonth') return getMonthBounds()
  if (view === 'next30') {
    const end = new Date()
    end.setDate(end.getDate() + 30)
    return { start: todayStr, end: end.toISOString().slice(0, 10) }
  }
  return null
}

export default function BookingsList() {
  const { showToast } = useToast()
  const { openBookingDrawer, bookingsRefreshKey } = useOutletContext() ?? {}
  const [bookings, setBookings] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(null)
  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')
  const [filters, setFilters] = useState({
    status: '',
    eventType: '',
    service: '',
    packageTier: '',
    paymentStatus: '',
    dateFrom: '',
    dateTo: '',
  })
  const [activeView, setActiveView] = useState(null)
  const [sort, setSort] = useState({ key: 'event_date', dir: 'asc' })
  const [visibleKeys, setVisibleKeys] = useState(loadVisibleColumns)
  const [selectedIds, setSelectedIds] = useState(() => new Set())
  const [bulkEditOpen, setBulkEditOpen] = useState(false)
  const [bulkApplying, setBulkApplying] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [deleting, setDeleting] = useState(false)

  useEffect(() => {
    const timeout = setTimeout(() => setSearch(searchInput.trim()), 250)
    return () => clearTimeout(timeout)
  }, [searchInput])

  useEffect(() => {
    localStorage.setItem(COLUMNS_STORAGE_KEY, JSON.stringify(visibleKeys))
  }, [visibleKeys])

  const load = async () => {
    setLoading(true)
    setLoadError(null)
    const { data, error } = await supabase
      .from('bookings')
      .select(
        'id, booking_code, event_date, event_time, buffet_time, event_type, event_motif, venue, pax, status, services, special_requests, package_tier, total_amount, balance, captain_id, captain:staff(name), clients(name, phone), booking_menu_items(dish_name, status)'
      )
      .order('event_date', { ascending: false })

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

  const handleToggleColumn = (key) => {
    setVisibleKeys((prev) => (prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]))
  }

  const handleSort = (key) => {
    setSort((prev) => (prev.key === key ? { key, dir: prev.dir === 'asc' ? 'desc' : 'asc' } : { key, dir: 'asc' }))
  }

  const handleToggleView = (key) => setActiveView((prev) => (prev === key ? null : key))

  const handleClearFilters = () => {
    setSearchInput('')
    setFilters({ status: '', eventType: '', service: '', packageTier: '', paymentStatus: '', dateFrom: '', dateTo: '' })
    setActiveView(null)
  }

  const hasActiveFilters = Boolean(
    search ||
      filters.status ||
      filters.eventType ||
      filters.service ||
      filters.packageTier ||
      filters.paymentStatus ||
      filters.dateFrom ||
      filters.dateTo ||
      activeView
  )

  // Raw (case-preserved) typed words, for highlighting matched text in the
  // table — kept separate from the normalized tokens used for matching below.
  const rawSearchTokens = useMemo(() => search.split(/\s+/).filter(Boolean), [search])

  // Each typed word must match SOMEWHERE in a booking (AND across words, OR
  // across fields) — accent/case-insensitive and independent of word order,
  // which is what makes "wu corporate" or "6 dec" work.
  const searchTokens = useMemo(() => normalizeText(search).split(/\s+/).filter(Boolean), [search])

  // Recomputed only when the fetched data changes, not on every keystroke.
  const searchIndex = useMemo(() => {
    const map = new Map()
    for (const b of bookings) map.set(b.id, buildSearchHaystack(b))
    return map
  }, [bookings])

  // Every filter except the Upcoming/Past/saved-view dimension — split out so
  // Upcoming and Past can each show how many of the CURRENT search+filter
  // results fall into them, without the chip itself narrowing that count.
  const passesCommonFilters = (b) => {
    if (filters.status && b.status !== filters.status) return false
    if (filters.eventType && b.event_type !== filters.eventType) return false
    if (filters.service && !(b.services ?? ['catering']).includes(filters.service)) return false
    if (filters.packageTier && b.package_tier !== filters.packageTier) return false
    if (filters.paymentStatus === 'paid' && Number(b.balance) > 0) return false
    if (filters.paymentStatus === 'balance' && !(Number(b.balance) > 0)) return false
    if (filters.dateFrom && b.event_date < filters.dateFrom) return false
    if (filters.dateTo && b.event_date > filters.dateTo) return false

    if (searchTokens.length > 0) {
      const haystack = searchIndex.get(b.id) ?? ''
      if (!searchTokens.every((token) => haystack.includes(token))) return false
    }

    return true
  }

  const commonMatches = useMemo(
    () => bookings.filter(passesCommonFilters),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [bookings, filters, searchTokens, searchIndex]
  )

  const todayStr = new Date().toISOString().slice(0, 10)
  const upcomingCount = useMemo(
    () => commonMatches.filter((b) => b.event_date >= todayStr).length,
    [commonMatches, todayStr]
  )
  const pastCount = useMemo(() => commonMatches.filter((b) => b.event_date < todayStr).length, [commonMatches, todayStr])

  const filteredRows = useMemo(() => {
    const viewRange = getSavedViewDateRange(activeView)

    return commonMatches.filter((b) => {
      if (activeView === 'upcoming' && b.event_date < todayStr) return false
      if (activeView === 'past' && b.event_date >= todayStr) return false
      if (activeView === 'hasBalance' && !(Number(b.balance) > 0)) return false
      if (activeView === 'noMenu' && (!hasCatering(b) || getConfirmedDishes(b).length > 0)) return false
      if (activeView === 'noCaptain' && b.captain_id) return false
      if (viewRange && (b.event_date < viewRange.start || b.event_date > viewRange.end)) return false

      return true
    })
  }, [commonMatches, activeView, todayStr])

  const sortedRows = useMemo(() => {
    const column = COLUMNS.find((c) => c.key === sort.key)
    if (!column) return filteredRows
    const dirMultiplier = sort.dir === 'asc' ? 1 : -1
    return [...filteredRows].sort((a, b) => {
      const va = column.value(a)
      const vb = column.value(b)
      if (typeof va === 'number' && typeof vb === 'number') return (va - vb) * dirMultiplier
      return String(va).localeCompare(String(vb)) * dirMultiplier
    })
  }, [filteredRows, sort])

  const visibleColumns = COLUMNS.filter((c) => visibleKeys.includes(c.key))

  const handleExport = async () => {
    const XLSX = await import('xlsx')
    const rows = sortedRows.map((row) => {
      const record = {}
      for (const col of visibleColumns) {
        record[col.label] = (col.exportValue ?? col.value)(row)
      }
      return record
    })
    const worksheet = XLSX.utils.json_to_sheet(rows)
    const workbook = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Bookings')
    XLSX.writeFile(workbook, `bookings-${new Date().toISOString().slice(0, 10)}.xlsx`)
  }

  const allSelected = sortedRows.length > 0 && sortedRows.every((b) => selectedIds.has(b.id))

  const handleToggleSelectAll = () => {
    setSelectedIds(allSelected ? new Set() : new Set(sortedRows.map((b) => b.id)))
  }

  const handleToggleSelectRow = (id) => {
    setSelectedIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const handleBulkApplyServices = async (services) => {
    setBulkApplying(true)
    const { error } = await supabase.from('bookings').update({ services }).in('id', Array.from(selectedIds))
    setBulkApplying(false)

    if (error) {
      showToast(error.message, 'error')
      return
    }

    showToast(`Services updated for ${selectedIds.size} booking${selectedIds.size === 1 ? '' : 's'}.`)
    setBulkEditOpen(false)
    setSelectedIds(new Set())
    load()
  }

  const handleDelete = async () => {
    if (!deleteTarget) return
    setDeleting(true)
    const { error } = await supabase.from('bookings').delete().eq('id', deleteTarget.id)
    setDeleting(false)

    if (error) {
      showToast(error.message, 'error')
      return
    }

    setBookings((prev) => prev.filter((b) => b.id !== deleteTarget.id))
    setDeleteTarget(null)
    showToast('Booking deleted.')
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="font-heading text-2xl font-bold text-wine">Bookings</h1>
          <p className="text-sm text-text-muted mt-1">
            {sortedRows.length} of {bookings.length} booking{bookings.length === 1 ? '' : 's'}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="secondary" size="sm" onClick={handleExport} disabled={sortedRows.length === 0}>
            <FileSpreadsheet className="w-4 h-4" />
            Export Excel
          </Button>
          <Button as={Link} to="/admin/bookings/new" size="sm">
            <Plus className="w-4 h-4" />
            New Booking
          </Button>
        </div>
      </div>

      {loadError && <ErrorBanner message={loadError} onRetry={load} />}

      {selectedIds.size > 0 && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-wine/30 bg-wine/5 px-4 py-2.5">
          <p className="text-sm text-wine font-medium">
            {selectedIds.size} selected
          </p>
          <div className="flex items-center gap-2">
            <Button size="sm" variant="secondary" onClick={() => setBulkEditOpen(true)}>
              <Tags className="w-4 h-4" />
              Bulk Edit Services
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setSelectedIds(new Set())}>
              Clear
            </Button>
          </div>
        </div>
      )}

      <div className="flex flex-wrap gap-2 overflow-x-auto">
        {SAVED_VIEWS.map((view) => (
          <button
            key={view.key}
            type="button"
            onClick={() => handleToggleView(view.key)}
            className={cn(
              'shrink-0 min-h-11 px-3 rounded-full text-sm font-medium border transition-colors whitespace-nowrap',
              activeView === view.key ? 'text-white border-wine' : 'text-text-muted border-gold/30 hover:border-wine/40'
            )}
            style={activeView === view.key ? { backgroundColor: '#6B1A1A' } : undefined}
          >
            {view.key === 'upcoming' ? `${view.label} (${upcomingCount})` : view.key === 'past' ? `${view.label} (${pastCount})` : view.label}
          </button>
        ))}
      </div>

      <div className="flex flex-col sm:flex-row flex-wrap gap-3 items-start sm:items-end">
        <Input
          label="Search"
          placeholder="Client, code, phone, venue, type, date…"
          className="w-full sm:w-56"
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
        />
        <Select
          label="Status"
          placeholder="All statuses"
          options={STATUS_OPTIONS}
          value={filters.status}
          onChange={(e) => setFilters((prev) => ({ ...prev, status: e.target.value }))}
        />
        <Select
          label="Type"
          placeholder="All event types"
          options={EVENT_TYPES}
          value={filters.eventType}
          onChange={(e) => setFilters((prev) => ({ ...prev, eventType: e.target.value }))}
        />
        <Select
          label="Service"
          placeholder="All services"
          options={SERVICE_OPTIONS}
          value={filters.service}
          onChange={(e) => setFilters((prev) => ({ ...prev, service: e.target.value }))}
        />
        <Select
          label="Package Tier"
          placeholder="All tiers"
          options={PACKAGE_TIER_OPTIONS}
          value={filters.packageTier}
          onChange={(e) => setFilters((prev) => ({ ...prev, packageTier: e.target.value }))}
        />
        <Select
          label="Payment"
          placeholder="All"
          options={PAYMENT_STATUS_OPTIONS}
          value={filters.paymentStatus}
          onChange={(e) => setFilters((prev) => ({ ...prev, paymentStatus: e.target.value }))}
        />
        <Input
          type="date"
          label="From date"
          value={filters.dateFrom}
          onChange={(e) => setFilters((prev) => ({ ...prev, dateFrom: e.target.value }))}
        />
        <Input
          type="date"
          label="To date"
          value={filters.dateTo}
          onChange={(e) => setFilters((prev) => ({ ...prev, dateTo: e.target.value }))}
        />
        <div className="flex items-center gap-2 ml-auto">
          {hasActiveFilters && (
            <Button variant="ghost" size="sm" onClick={handleClearFilters}>
              <X className="w-4 h-4" />
              Clear
            </Button>
          )}
          <ColumnToggle visibleKeys={visibleKeys} onToggle={handleToggleColumn} />
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-24">
          <Spinner className="w-8 h-8" />
        </div>
      ) : sortedRows.length === 0 && !loadError ? (
        <EmptyState
          icon={CalendarDays}
          title="No bookings found"
          description={hasActiveFilters ? 'Try adjusting or clearing your filters.' : 'Create your first booking to get started.'}
          action={
            !hasActiveFilters && (
              <Button as={Link} to="/admin/bookings/new">
                <Plus className="w-4 h-4" />
                New Booking
              </Button>
            )
          }
        />
      ) : sortedRows.length > 0 ? (
        <div className="bg-warm-white rounded-xl border border-gold/20 shadow-sm overflow-auto max-h-[calc(100vh-22rem)]">
          <table className="w-full text-sm border-collapse">
            <thead className="sticky top-0 z-20 bg-cream">
              <tr>
                <th className="w-11 px-3 py-2.5 border-b border-gold/20 sticky left-0 z-30 bg-cream">
                  <input
                    type="checkbox"
                    className="rounded border-gold/40 text-wine focus:ring-2 focus:ring-wine/30"
                    checked={allSelected}
                    onChange={handleToggleSelectAll}
                    aria-label="Select all bookings"
                  />
                </th>
                {visibleColumns.map((col) => (
                  <th
                    key={col.key}
                    onClick={() => handleSort(col.key)}
                    className={cn(
                      'px-3 py-2.5 font-medium text-text-dark whitespace-nowrap cursor-pointer select-none border-b border-gold/20',
                      col.align === 'right' ? 'text-right' : 'text-left',
                      col.key === 'client' && 'sticky left-11 z-20 bg-cream'
                    )}
                  >
                    <span className={cn('inline-flex items-center gap-1', col.align === 'right' && 'flex-row-reverse')}>
                      {col.label}
                      {sort.key === col.key ? (
                        sort.dir === 'asc' ? (
                          <ChevronUp className="w-3.5 h-3.5" />
                        ) : (
                          <ChevronDown className="w-3.5 h-3.5" />
                        )
                      ) : (
                        <ChevronsUpDown className="w-3.5 h-3.5 text-text-muted/50" />
                      )}
                    </span>
                  </th>
                ))}
                <th className="px-3 py-2.5 border-b border-gold/20" />
              </tr>
            </thead>
            <tbody className="divide-y divide-gold/10">
              {sortedRows.map((booking) => {
                const isSelected = selectedIds.has(booking.id)
                return (
                  <tr
                    key={booking.id}
                    onClick={() => openBookingDrawer?.(booking.id)}
                    className={cn('group cursor-pointer hover:bg-cream/50 transition-colors', isSelected && 'bg-wine/5')}
                  >
                    <td
                      className={cn(
                        'w-11 px-3 py-2.5 sticky left-0 z-10 bg-warm-white group-hover:bg-cream/50',
                        isSelected && 'bg-wine/5'
                      )}
                      onClick={(e) => e.stopPropagation()}
                    >
                      <input
                        type="checkbox"
                        className="rounded border-gold/40 text-wine focus:ring-2 focus:ring-wine/30"
                        checked={isSelected}
                        onChange={() => handleToggleSelectRow(booking.id)}
                        aria-label={`Select booking for ${booking.clients?.name ?? 'client'}`}
                      />
                    </td>
                    {visibleColumns.map((col) => (
                      <td
                        key={col.key}
                        className={cn(
                          'px-3 py-2.5 text-text-dark whitespace-nowrap max-w-[220px] truncate',
                          col.align === 'right' ? 'text-right' : 'text-left',
                          col.key === 'client' &&
                            cn('sticky left-11 z-10 bg-warm-white group-hover:bg-cream/50', isSelected && 'bg-wine/5')
                        )}
                      >
                        {col.render(booking, { searchTokens: rawSearchTokens })}
                      </td>
                    ))}
                    <td className="px-3 py-2.5 whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                      <div className="flex items-center gap-1 justify-end">
                        <Button as={Link} to={`/admin/bookings/${booking.id}/edit`} variant="ghost" size="sm" aria-label="Edit booking">
                          <Pencil className="w-4 h-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="text-danger hover:bg-danger/10"
                          aria-label="Delete booking"
                          onClick={() => setDeleteTarget(booking)}
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      ) : null}

      <BulkEditServicesModal
        open={bulkEditOpen}
        onClose={() => setBulkEditOpen(false)}
        onApply={handleBulkApplyServices}
        applying={bulkApplying}
        count={selectedIds.size}
      />

      <Modal
        open={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        title="Delete Booking"
        footer={
          <>
            <Button variant="secondary" onClick={() => setDeleteTarget(null)} disabled={deleting}>
              Cancel
            </Button>
            <Button variant="danger" onClick={handleDelete} disabled={deleting}>
              {deleting ? 'Deleting…' : 'Delete'}
            </Button>
          </>
        }
      >
        <p className="text-sm text-text-dark">
          Are you sure you want to delete booking <strong>{deleteTarget?.booking_code}</strong> for{' '}
          <strong>{deleteTarget?.clients?.name}</strong>? This will permanently remove the booking and
          all associated payments, menu items, and updates. This action cannot be undone.
        </p>
      </Modal>
    </div>
  )
}
