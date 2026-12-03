import { useEffect, useRef, useState } from 'react'
import { Search, X } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { formatShortDate } from '../../lib/utils'

const MIN_QUERY_LENGTH = 2
const RESULT_LIMIT = 8

async function searchBookings(query) {
  const [byCode, byClient] = await Promise.all([
    supabase
      .from('bookings')
      .select('id, booking_code, event_date, event_type, clients(name)')
      .ilike('booking_code', `%${query}%`)
      .limit(RESULT_LIMIT),
    supabase
      .from('bookings')
      .select('id, booking_code, event_date, event_type, clients!inner(name)')
      .ilike('clients.name', `%${query}%`)
      .limit(RESULT_LIMIT),
  ])

  const byId = new Map()
  for (const row of [...(byCode.data ?? []), ...(byClient.data ?? [])]) {
    byId.set(row.id, row)
  }
  return Array.from(byId.values()).slice(0, RESULT_LIMIT)
}

// Quick client/booking-code lookup in the admin header — opens straight
// into the shared booking detail drawer, same as every other entry point
// (Table, Pipeline, Calendar, notifications).
export default function GlobalSearch({ onOpenBooking }) {
  const [query, setQuery] = useState('')
  const [results, setResults] = useState([])
  const [open, setOpen] = useState(false)
  const [loading, setLoading] = useState(false)
  const containerRef = useRef(null)

  useEffect(() => {
    const trimmed = query.trim()
    if (trimmed.length < MIN_QUERY_LENGTH) {
      setResults([])
      setLoading(false)
      return
    }

    setLoading(true)
    const timeout = setTimeout(async () => {
      const rows = await searchBookings(trimmed)
      setResults(rows)
      setLoading(false)
    }, 300)

    return () => clearTimeout(timeout)
  }, [query])

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) setOpen(false)
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  const handleSelect = (bookingId) => {
    onOpenBooking(bookingId)
    setOpen(false)
    setQuery('')
  }

  const handleClear = () => {
    setQuery('')
    setResults([])
  }

  const showDropdown = open && query.trim().length >= MIN_QUERY_LENGTH

  return (
    <div ref={containerRef} className="relative w-full max-w-xs">
      <Search className="w-4 h-4 text-text-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
      <input
        type="text"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        onFocus={() => setOpen(true)}
        placeholder="Search client or booking code…"
        className="w-full pl-9 pr-8 py-2 rounded-lg border border-gold/30 bg-cream/60 text-sm text-text-dark placeholder:text-text-muted focus:outline-none focus:ring-2 focus:ring-wine/30 focus:border-wine focus:bg-warm-white transition-colors"
      />
      {query && (
        <button
          type="button"
          onClick={handleClear}
          aria-label="Clear search"
          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-text-muted hover:text-wine"
        >
          <X className="w-4 h-4" />
        </button>
      )}

      {showDropdown && (
        <div className="absolute left-0 top-full mt-2 z-50 w-full min-w-[280px] bg-warm-white rounded-xl border border-gold/20 shadow-lg overflow-hidden">
          {loading ? (
            <p className="px-4 py-3 text-sm text-text-muted">Searching…</p>
          ) : results.length === 0 ? (
            <p className="px-4 py-3 text-sm text-text-muted">No bookings found.</p>
          ) : (
            <ul className="divide-y divide-gold/10 max-h-80 overflow-y-auto">
              {results.map((row) => (
                <li key={row.id}>
                  <button
                    type="button"
                    onClick={() => handleSelect(row.id)}
                    className="w-full text-left px-4 py-2.5 hover:bg-cream/60 transition-colors"
                  >
                    <p className="text-sm font-medium text-text-dark truncate">
                      {row.clients?.name ?? 'Unknown client'} · {row.booking_code}
                    </p>
                    <p className="text-xs text-text-muted">
                      {row.event_type} · {formatShortDate(row.event_date)}
                    </p>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  )
}
