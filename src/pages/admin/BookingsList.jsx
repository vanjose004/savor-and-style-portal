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
} from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { useToast } from '../../hooks/useToast'
import Button from '../../components/ui/Button'
import Input from '../../components/ui/Input'
import Select from '../../components/ui/Select'
import Modal from '../../components/ui/Modal'
import StatusBadge from '../../components/ui/StatusBadge'
import Spinner from '../../components/ui/Spinner'
import EmptyState from '../../components/ui/EmptyState'
import { BOOKING_STATUSES, EVENT_TYPES } from '../../lib/constants'
import { cn, formatCurrency, formatDate, formatTime, getPaymentProgress, getWeekBounds } from '../../lib/utils'

const STATUS_OPTIONS = BOOKING_STATUSES.map((s) => ({ value: s, label: s.charAt(0).toUpperCase() + s.slice(1) }))
const COLUMNS_STORAGE_KEY = 'admin:bookings-table-columns'

function getConfirmedDishes(booking) {
  return (booking.booking_menu_items ?? []).filter((item) => item.status === 'confirmed').map((item) => item.dish_name)
}

const COLUMNS = [
  {
    key: 'event_date',
    label: 'Event Date',
    value: (b) => b.event_date ?? '',
    render: (b) => formatDate(b.event_date),
  },
  {
    key: 'client',
    label: 'Client',
    value: (b) => b.clients?.name ?? '',
    render: (b) => b.clients?.name ?? '—',
  },
  {
    key: 'event_type',
    label: 'Uri',
    value: (b) => b.event_type ?? '',
    render: (b) => b.event_type || '—',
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
    render: (b) => (b.buffet_time ? formatTime(b.buffet_time) : '—'),
  },
  {
    key: 'event_motif',
    label: 'Motif',
    value: (b) => b.event_motif ?? '',
    render: (b) => b.event_motif || '—',
  },
  {
    key: 'venue',
    label: 'Venue',
    value: (b) => b.venue ?? '',
    render: (b) => b.venue || '—',
  },
  {
    key: 'menu',
    label: 'Menu',
    value: (b) => getConfirmedDishes(b).length,
    exportValue: (b) => getConfirmedDishes(b).join(', ') || 'No menu yet',
    render: (b) => {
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
    label: 'Bayad',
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
              className="flex items-center gap-2 px-2 py-1.5 rounded-lg text-sm text-text-dark hover:bg-cream cursor-pointer"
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

const SAVED_VIEWS = [
  { key: 'thisWeek', label: 'Ngayong Linggo' },
  { key: 'hasBalance', label: 'May Balance Pa' },
  { key: 'noMenu', label: 'Walang Menu Pa' },
  { key: 'noCaptain', label: 'Walang Captain Pa' },
]

export default function BookingsList() {
  const { showToast } = useToast()
  const { openBookingDrawer, bookingsRefreshKey } = useOutletContext() ?? {}
  const [bookings, setBookings] = useState([])
  const [loading, setLoading] = useState(true)
  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')
  const [filters, setFilters] = useState({ status: '', eventType: '', dateFrom: '', dateTo: '' })
  const [activeView, setActiveView] = useState(null)
  const [sort, setSort] = useState({ key: 'event_date', dir: 'asc' })
  const [visibleKeys, setVisibleKeys] = useState(loadVisibleColumns)
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [deleting, setDeleting] = useState(false)

  useEffect(() => {
    const timeout = setTimeout(() => setSearch(searchInput.trim().toLowerCase()), 300)
    return () => clearTimeout(timeout)
  }, [searchInput])

  useEffect(() => {
    localStorage.setItem(COLUMNS_STORAGE_KEY, JSON.stringify(visibleKeys))
  }, [visibleKeys])

  const load = async () => {
    setLoading(true)
    const { data, error } = await supabase
      .from('bookings')
      .select(
        'id, booking_code, event_date, event_time, buffet_time, event_type, event_motif, venue, pax, status, total_amount, balance, captain_id, captain:staff(name), clients(name), booking_menu_items(dish_name, status)'
      )
      .order('event_date', { ascending: false })

    if (error) {
      showToast(error.message, 'error')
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
    setFilters({ status: '', eventType: '', dateFrom: '', dateTo: '' })
    setActiveView(null)
  }

  const hasActiveFilters = Boolean(
    search || filters.status || filters.eventType || filters.dateFrom || filters.dateTo || activeView
  )

  const filteredRows = useMemo(() => {
    const weekRange = activeView === 'thisWeek' ? getWeekBounds() : null

    return bookings.filter((b) => {
      if (filters.status && b.status !== filters.status) return false
      if (filters.eventType && b.event_type !== filters.eventType) return false
      if (filters.dateFrom && b.event_date < filters.dateFrom) return false
      if (filters.dateTo && b.event_date > filters.dateTo) return false

      if (search) {
        const haystack = `${b.clients?.name ?? ''} ${b.booking_code ?? ''} ${b.venue ?? ''} ${b.event_motif ?? ''}`.toLowerCase()
        if (!haystack.includes(search)) return false
      }

      if (activeView === 'hasBalance' && !(Number(b.balance) > 0)) return false
      if (activeView === 'noMenu' && getConfirmedDishes(b).length > 0) return false
      if (activeView === 'noCaptain' && b.captain_id) return false
      if (weekRange && (b.event_date < weekRange.start || b.event_date > weekRange.end)) return false

      return true
    })
  }, [bookings, filters, search, activeView])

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

      <div className="flex flex-wrap gap-2">
        {SAVED_VIEWS.map((view) => (
          <button
            key={view.key}
            type="button"
            onClick={() => handleToggleView(view.key)}
            className={cn(
              'px-3 py-1.5 rounded-full text-sm font-medium border transition-colors whitespace-nowrap',
              activeView === view.key ? 'text-white border-wine' : 'text-text-muted border-gold/30 hover:border-wine/40'
            )}
            style={activeView === view.key ? { backgroundColor: '#6B1A1A' } : undefined}
          >
            {view.label}
          </button>
        ))}
      </div>

      <div className="flex flex-col sm:flex-row flex-wrap gap-3 items-start sm:items-end">
        <Input
          label="Search"
          placeholder="Client, code, venue, motif…"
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
          label="Uri"
          placeholder="All event types"
          options={EVENT_TYPES}
          value={filters.eventType}
          onChange={(e) => setFilters((prev) => ({ ...prev, eventType: e.target.value }))}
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
      ) : sortedRows.length === 0 ? (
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
      ) : (
        <div className="bg-warm-white rounded-xl border border-gold/20 shadow-sm overflow-auto max-h-[calc(100vh-22rem)]">
          <table className="w-full text-sm border-collapse">
            <thead className="sticky top-0 z-10 bg-cream">
              <tr>
                {visibleColumns.map((col) => (
                  <th
                    key={col.key}
                    onClick={() => handleSort(col.key)}
                    className={cn(
                      'px-3 py-2.5 font-medium text-text-dark whitespace-nowrap cursor-pointer select-none border-b border-gold/20',
                      col.align === 'right' ? 'text-right' : 'text-left'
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
              {sortedRows.map((booking) => (
                <tr
                  key={booking.id}
                  onClick={() => openBookingDrawer?.(booking.id)}
                  className="cursor-pointer hover:bg-cream/50 transition-colors"
                >
                  {visibleColumns.map((col) => (
                    <td
                      key={col.key}
                      className={cn(
                        'px-3 py-2.5 text-text-dark whitespace-nowrap max-w-[220px] truncate',
                        col.align === 'right' ? 'text-right' : 'text-left'
                      )}
                    >
                      {col.render(booking)}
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
              ))}
            </tbody>
          </table>
        </div>
      )}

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
