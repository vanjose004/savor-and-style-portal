import { useEffect, useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import { TrendingUp, Banknote, AlertCircle, CalendarClock, CalendarDays, ClipboardList } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { useToast } from '../../hooks/useToast'
import Card from '../../components/ui/Card'
import StatCard from '../../components/ui/StatCard'
import StatusBadge from '../../components/ui/StatusBadge'
import Badge from '../../components/ui/Badge'
import Spinner from '../../components/ui/Spinner'
import EmptyState from '../../components/ui/EmptyState'
import ErrorBanner from '../../components/ui/ErrorBanner'
import { cn, formatCurrency, formatDate, formatTime, getMonthBounds, getWeekBounds } from '../../lib/utils'
import { SERVICE_TYPES, SERVICE_TYPE_LABELS } from '../../lib/constants'

const PERIOD_FILTERS = [
  { key: 'today', label: 'Today' },
  { key: 'week', label: 'This Week' },
  { key: 'month', label: 'This Month' },
]

const ACTION_HORIZON_DAYS = 14
const BALANCE_DUE_DAYS = 7

function toDateString(date) {
  return date.toISOString().slice(0, 10)
}

function getPeriodBounds(period) {
  if (period === 'today') {
    const today = toDateString(new Date())
    return { start: today, end: today }
  }
  if (period === 'week') return getWeekBounds()
  return getMonthBounds()
}

function hasCatering(booking) {
  return (booking.services ?? ['catering']).includes('catering')
}

function getActionReasons(booking, balanceDueCutoff) {
  const reasons = []
  const hasConfirmedMenu = (booking.booking_menu_items ?? []).some((item) => item.status === 'confirmed')
  if (hasCatering(booking) && !hasConfirmedMenu) reasons.push('No menu yet')
  if (!booking.captain_id) reasons.push('No captain')
  if (Number(booking.balance) > 0 && booking.event_date <= balanceDueCutoff) reasons.push('Balance due')
  return reasons
}

function getServiceBreakdown(bookings) {
  return SERVICE_TYPES.map((type) => {
    const matching = bookings.filter((b) => (b.services ?? ['catering']).includes(type))
    return {
      type,
      label: SERVICE_TYPE_LABELS[type],
      count: matching.length,
      revenue: matching.reduce((sum, b) => sum + Number(b.total_amount), 0),
    }
  })
}

export default function AdminDashboard() {
  const { showToast } = useToast()
  const { openBookingDrawer } = useOutletContext() ?? {}
  const [period, setPeriod] = useState('month')
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(null)
  const [kpis, setKpis] = useState({ revenue: 0, collected: 0, pendingBalance: 0, eventCount: 0 })
  const [serviceBreakdown, setServiceBreakdown] = useState([])
  const [actionItems, setActionItems] = useState([])
  const [thisWeekEvents, setThisWeekEvents] = useState([])
  const [refreshKey, setRefreshKey] = useState(0)

  useEffect(() => {
    const channel = supabase
      .channel('admin-dashboard-live')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'bookings' }, () => setRefreshKey((k) => k + 1))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'payments' }, () => setRefreshKey((k) => k + 1))
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [])

  useEffect(() => {
    let cancelled = false

    async function load() {
      setLoading(true)
      setLoadError(null)

      const { start, end } = getPeriodBounds(period)
      const today = new Date()
      const horizon = new Date(today)
      horizon.setDate(horizon.getDate() + ACTION_HORIZON_DAYS)
      const balanceDueCutoff = new Date(today)
      balanceDueCutoff.setDate(balanceDueCutoff.getDate() + BALANCE_DUE_DAYS)
      const weekBounds = getWeekBounds()

      const [revenueRes, collectedRes, pendingBalanceRes, eventCountRes, actionRes, thisWeekRes] = await Promise.all([
        supabase
          .from('bookings')
          .select('total_amount, services')
          .gte('event_date', start)
          .lte('event_date', end)
          .neq('status', 'cancelled'),
        supabase.from('payments').select('amount').gte('paid_at', `${start}T00:00:00`).lte('paid_at', `${end}T23:59:59`),
        supabase.from('bookings').select('balance').gte('event_date', start).lte('event_date', end).gt('balance', 0).neq('status', 'cancelled'),
        supabase.from('bookings').select('*', { count: 'exact', head: true }).gte('event_date', start).lte('event_date', end).neq('status', 'cancelled'),
        supabase
          .from('bookings')
          .select('id, booking_code, event_date, pax, balance, captain_id, services, clients(name), booking_menu_items(status)')
          .gte('event_date', toDateString(today))
          .lte('event_date', toDateString(horizon))
          .neq('status', 'cancelled')
          .order('event_date', { ascending: true }),
        supabase
          .from('bookings')
          .select('id, booking_code, event_date, event_time, pax, status, clients(name)')
          .gte('event_date', weekBounds.start)
          .lte('event_date', weekBounds.end)
          .neq('status', 'cancelled')
          .order('event_date', { ascending: true }),
      ])

      if (cancelled) return

      const firstError = [revenueRes, collectedRes, pendingBalanceRes, eventCountRes, actionRes, thisWeekRes]
        .map((res) => res.error)
        .find(Boolean)

      if (firstError) {
        showToast(firstError.message, 'error')
        setLoadError(firstError.message)
        setLoading(false)
        return
      }

      setKpis({
        revenue: (revenueRes.data ?? []).reduce((sum, b) => sum + Number(b.total_amount), 0),
        collected: (collectedRes.data ?? []).reduce((sum, p) => sum + Number(p.amount), 0),
        pendingBalance: (pendingBalanceRes.data ?? []).reduce((sum, b) => sum + Number(b.balance), 0),
        eventCount: eventCountRes.count ?? 0,
      })

      setServiceBreakdown(getServiceBreakdown(revenueRes.data ?? []))

      const balanceDueCutoffStr = toDateString(balanceDueCutoff)
      setActionItems(
        (actionRes.data ?? [])
          .map((b) => ({ ...b, reasons: getActionReasons(b, balanceDueCutoffStr) }))
          .filter((b) => b.reasons.length > 0)
      )

      setThisWeekEvents(thisWeekRes.data ?? [])
      setLoading(false)
    }

    load().catch((err) => {
      if (!cancelled) {
        showToast(err.message, 'error')
        setLoadError(err.message)
        setLoading(false)
      }
    })

    return () => {
      cancelled = true
    }
  }, [period, refreshKey, showToast])

  const periodLabel = PERIOD_FILTERS.find((p) => p.key === period)?.label ?? ''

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
          <h1 className="font-heading text-2xl font-bold text-wine">Dashboard</h1>
          <p className="text-sm text-text-muted mt-1">Overview of bookings and payments.</p>
        </div>
        <div className="flex gap-2 overflow-x-auto">
          {PERIOD_FILTERS.map((p) => (
            <button
              key={p.key}
              type="button"
              onClick={() => setPeriod(p.key)}
              className={cn(
                'shrink-0 min-h-11 px-3 rounded-full text-sm font-medium border transition-colors whitespace-nowrap',
                period === p.key ? 'text-white border-wine' : 'text-text-muted border-gold/30 hover:border-wine/40'
              )}
              style={period === p.key ? { backgroundColor: '#6B1A1A' } : undefined}
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      {loadError && <ErrorBanner message={loadError} onRetry={() => setRefreshKey((k) => k + 1)} />}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <StatCard icon={TrendingUp} label={`Revenue (${periodLabel})`} value={formatCurrency(kpis.revenue)} />
        <StatCard icon={Banknote} label={`Collected (${periodLabel})`} value={formatCurrency(kpis.collected)} />
        <StatCard icon={AlertCircle} label={`Pending Balance (${periodLabel})`} value={formatCurrency(kpis.pendingBalance)} />
        <StatCard icon={CalendarClock} label={`Events (${periodLabel})`} value={kpis.eventCount} />
      </div>

      <Card title={`By Service (${periodLabel})`}>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {serviceBreakdown.map((service) => (
            <div key={service.type} className="rounded-lg border border-gold/15 px-3 py-2.5">
              <p className="text-xs font-medium text-text-muted uppercase tracking-wide">{service.label}</p>
              <p className="text-base font-bold text-text-dark mt-0.5">{formatCurrency(service.revenue)}</p>
              <p className="text-xs text-text-muted mt-0.5">
                {service.count} event{service.count === 1 ? '' : 's'}
              </p>
            </div>
          ))}
        </div>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card title="Needs Attention">
          {actionItems.length === 0 ? (
            <EmptyState
              icon={ClipboardList}
              title="Nothing needs attention"
              description={`Every event in the next ${ACTION_HORIZON_DAYS} days has a menu (where needed), a captain, and an up-to-date balance.`}
            />
          ) : (
            <ul className="divide-y divide-gold/10">
              {actionItems.map((booking) => (
                <li key={booking.id}>
                  <button
                    type="button"
                    onClick={() => openBookingDrawer?.(booking.id)}
                    className="w-full flex items-start justify-between gap-4 py-3 -mx-2 px-2 rounded-lg hover:bg-cream/60 transition-colors text-left"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-text-dark truncate">
                        {booking.clients?.name ?? 'Unknown client'} · {formatDate(booking.event_date)}
                      </p>
                      <div className="flex flex-wrap gap-1 mt-1.5">
                        {booking.reasons.map((reason) => (
                          <Badge key={reason} color="warning">
                            {reason}
                          </Badge>
                        ))}
                      </div>
                    </div>
                    {Number(booking.balance) > 0 && (
                      <span className="text-sm font-medium text-danger shrink-0">{formatCurrency(booking.balance)}</span>
                    )}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card title="This Week's Events">
          {thisWeekEvents.length === 0 ? (
            <EmptyState
              icon={CalendarDays}
              title="No events this week"
              description="Bookings with an event date this week will appear here."
            />
          ) : (
            <ul className="divide-y divide-gold/10">
              {thisWeekEvents.map((booking) => (
                <li key={booking.id}>
                  <button
                    type="button"
                    onClick={() => openBookingDrawer?.(booking.id)}
                    className="w-full flex items-center justify-between gap-4 py-3 -mx-2 px-2 rounded-lg hover:bg-cream/60 transition-colors text-left"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-text-dark truncate">
                        {booking.clients?.name ?? 'Unknown client'}
                      </p>
                      <p className="text-xs text-text-muted mt-0.5">
                        {formatDate(booking.event_date)}
                        {booking.event_time ? ` · ${formatTime(booking.event_time)}` : ''}
                        {booking.pax ? ` · ${booking.pax} pax` : ''}
                      </p>
                    </div>
                    <StatusBadge status={booking.status} />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  )
}
