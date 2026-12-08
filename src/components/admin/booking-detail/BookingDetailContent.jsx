import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { X, Pencil, Trash2, Users2 } from 'lucide-react'
import { supabase } from '../../../lib/supabase'
import { useToast } from '../../../hooks/useToast'
import Card from '../../ui/Card'
import Button from '../../ui/Button'
import Spinner from '../../ui/Spinner'
import StatusBadge from '../../ui/StatusBadge'
import Field from '../../ui/Field'
import Modal from '../../ui/Modal'
import { cn, formatDate, formatTime, formatCurrency } from '../../../lib/utils'
import { LECHON_NOTE, KIDS_EVENT_TYPES } from '../../../lib/constants'
import { calculateBookingQuote } from '../../../lib/bookings'
import ServicesCard from './ServicesCard'
import PackageTierCard from './PackageTierCard'
import MenuSection from './MenuSection'
import FreebiesSection from './FreebiesSection'
import PaymentSection from './PaymentSection'
import ContractSection from './ContractSection'
import UpdatesTimeline from './UpdatesTimeline'
import ChangeRequestsSection from './ChangeRequestsSection'
import EventLogisticsCard from './EventLogisticsCard'
import InternalNotesCard from './InternalNotesCard'
import ClientPortalCard from './ClientPortalCard'
import WeddingPortalCard from './WeddingPortalCard'
import EventCheckinQRCard from './EventCheckinQRCard'

const TABS = [
  { key: 'details', label: 'Details' },
  { key: 'menu', label: 'Menu' },
  { key: 'payments', label: 'Payments' },
  { key: 'team', label: 'Team' },
]

// Shared by the full booking detail page and the slide-over drawer opened
// from the bookings list / notification bell. Both now render the same
// tabbed layout — the standalone "page" variant is kept for safety but the
// normal route (/admin/bookings/:id) opens this as a drawer over the list.
export default function BookingDetailContent({ bookingId, variant = 'page', onClose, onDeleted }) {
  const navigate = useNavigate()
  const { showToast } = useToast()
  const [booking, setBooking] = useState(null)
  const [loading, setLoading] = useState(true)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [activeTab, setActiveTab] = useState('details')

  // Only the 4 cards that already track their own unsaved-edit state report
  // here (Services, Package Tier, Event Logistics, Internal Notes) — every
  // other card in this drawer either saves immediately with no draft state
  // (Menu, Freebies, Payments, Contract) or has nothing to lose on close.
  const dirtyRef = useRef({ services: false, packageTier: false, logistics: false, notes: false })
  const setCardDirty = useCallback(
    (key) => (value) => {
      dirtyRef.current[key] = value
    },
    []
  )

  const loadBooking = useCallback(async () => {
    const { data, error } = await supabase.from('bookings').select('*, clients(*)').eq('id', bookingId).single()
    if (error) {
      showToast(error.message, 'error')
      return
    }
    setBooking(data)
  }, [bookingId, showToast])

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setBooking(null)
    setActiveTab('details')
    dirtyRef.current = { services: false, packageTier: false, logistics: false, notes: false }
    loadBooking().finally(() => {
      if (!cancelled) setLoading(false)
    })
    return () => {
      cancelled = true
    }
  }, [loadBooking])

  const requestClose = useCallback(() => {
    const hasUnsavedChanges = Object.values(dirtyRef.current).some(Boolean)
    if (hasUnsavedChanges && !window.confirm('May mga hindi pa na-save na pagbabago. Isara pa rin?')) {
      return
    }
    if (onClose) onClose()
    else navigate('/admin/bookings')
  }, [onClose, navigate])

  useEffect(() => {
    if (variant !== 'drawer') return undefined
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') requestClose()
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [variant, requestClose])

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24">
        <Spinner className="w-8 h-8" />
      </div>
    )
  }

  if (!booking) {
    return <p className="text-sm text-text-muted p-4">Booking not found.</p>
  }

  const quote = calculateBookingQuote(booking)
  const hasCatering = (booking.services ?? ['catering']).includes('catering')

  const handleDelete = async () => {
    setDeleting(true)
    const { error } = await supabase.from('bookings').delete().eq('id', booking.id)
    setDeleting(false)

    if (error) {
      showToast(error.message, 'error')
      return
    }

    showToast('Booking deleted.')
    setDeleteOpen(false)
    onDeleted?.(booking.id)
    if (onClose) onClose()
    else navigate('/admin/bookings')
  }

  const detailsTab = (
    <>
      <div className="flex items-center justify-end gap-2">
        <Button as={Link} to={`/admin/bookings/${booking.id}/edit`} variant="secondary" size="sm">
          <Pencil className="w-4 h-4" />
          Edit Booking
        </Button>
        <Button
          variant="ghost"
          size="sm"
          className="text-danger hover:bg-danger/10"
          onClick={() => setDeleteOpen(true)}
        >
          <Trash2 className="w-4 h-4" />
          Delete Booking
        </Button>
      </div>

      <Card title="Client Information">
        <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3 text-sm">
          <Field label="Name" value={booking.clients?.name || '—'} />
          <Field label="Phone" value={booking.clients?.phone || '—'} />
          <Field label="Email" value={booking.clients?.email || '—'} />
          <Field label="Address" value={booking.clients?.address || '—'} />
        </dl>
      </Card>

      <ServicesCard booking={booking} onChange={loadBooking} onDirtyChange={setCardDirty('services')} />
      <PackageTierCard booking={booking} onChange={loadBooking} onDirtyChange={setCardDirty('packageTier')} />

      <Card title="Event Details">
        <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3 text-sm">
          <Field label="Event Type" value={booking.event_type} />
          <Field label="Date" value={formatDate(booking.event_date)} />
          <Field label="Time" value={booking.event_time ? formatTime(booking.event_time) : '—'} />
          <Field label="Event Motif" value={booking.event_motif || '—'} />
          <Field label="Pax" value={booking.pax ?? '—'} />
          <Field label="Service Hours" value={booking.service_hours ?? 0} />
          {booking.menu_package && <Field label="Menu Package" value={booking.menu_package} />}
          <Field label="Client Has Lechon" value={booking.lechon_chopping ? 'Yes' : 'No'} />
          {KIDS_EVENT_TYPES.includes(booking.event_type) && (
            <>
              <Field label="Number of Adults" value={booking.num_adults ?? '—'} />
              <Field label="Number of Kids" value={booking.num_kids ?? '—'} />
            </>
          )}
        </dl>
        {booking.lechon_chopping && (
          <div className="mt-4 pt-4 border-t border-gold/10">
            <p className="text-sm text-wine font-medium">{LECHON_NOTE}</p>
          </div>
        )}
        {quote && (
          <div className="mt-4 pt-4 border-t border-gold/10">
            <p className="text-text-muted text-sm mb-1">Price Breakdown (estimate)</p>
            <dl className="text-sm text-text-dark space-y-0.5">
              <div className="flex justify-between">
                <dt>{booking.menu_package}</dt>
                <dd>{formatCurrency(quote.packagePrice)}</dd>
              </div>
              {quote.lechonFee > 0 && (
                <div className="flex justify-between">
                  <dt>Lechon chopping fee</dt>
                  <dd>{formatCurrency(quote.lechonFee)}</dd>
                </div>
              )}
              <div className="flex justify-between font-semibold text-wine border-t border-gold/10 mt-1 pt-1">
                <dt>Estimated Total</dt>
                <dd>{formatCurrency(quote.total)}</dd>
              </div>
            </dl>
            <p className="text-xs text-text-muted mt-1">
              Placeholder pricing — confirm against the quotation app before finalizing the contract amount.
            </p>
          </div>
        )}
        {KIDS_EVENT_TYPES.includes(booking.event_type) && booking.kids_menu?.length > 0 && (
          <div className="mt-4 pt-4 border-t border-gold/10">
            <p className="text-text-muted text-sm mb-1">Kids Menu</p>
            <ul className="grid grid-cols-1 sm:grid-cols-2 gap-1 text-sm text-text-dark">
              {booking.kids_menu.map((item) => (
                <li key={item} className="flex gap-1.5">
                  <span aria-hidden="true">•</span>
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
        {booking.special_requests && (
          <div className="mt-4 pt-4 border-t border-gold/10">
            <p className="text-text-muted text-sm mb-1">Special Requests</p>
            <p className="text-sm text-text-dark whitespace-pre-wrap">{booking.special_requests}</p>
          </div>
        )}
      </Card>

      <Card title="Venue Information">
        <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3 text-sm">
          <Field label="Venue Name" value={booking.venue || '—'} />
          <Field label="Venue Contact Number" value={booking.venue_contact_number || '—'} />
          <Field label="Access Time" value={booking.venue_access_time || '—'} />
          <Field
            label="Pin Location"
            value={
              booking.venue_pin_location ? (
                /^https?:\/\//i.test(booking.venue_pin_location) ? (
                  <a
                    href={booking.venue_pin_location}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-wine hover:underline break-all"
                  >
                    {booking.venue_pin_location}
                  </a>
                ) : (
                  booking.venue_pin_location
                )
              ) : (
                '—'
              )
            }
          />
        </dl>
      </Card>

      <FreebiesSection booking={booking} onChange={loadBooking} />
      <EventLogisticsCard
        booking={booking}
        hasCatering={hasCatering}
        onChange={loadBooking}
        onDirtyChange={setCardDirty('logistics')}
      />
      <InternalNotesCard booking={booking} onChange={loadBooking} onDirtyChange={setCardDirty('notes')} />
      <ClientPortalCard booking={booking} />
      <WeddingPortalCard booking={booking} />
      <EventCheckinQRCard booking={booking} />
      <UpdatesTimeline bookingId={booking.id} />
      <ChangeRequestsSection bookingId={booking.id} />
    </>
  )

  const menuTab = hasCatering ? (
    <MenuSection bookingId={booking.id} menuConfirmed={booking.menu_confirmed} onChange={loadBooking} />
  ) : (
    <p className="text-sm text-text-muted">This booking doesn't include catering, so there's no menu to confirm.</p>
  )

  const paymentsTab = (
    <>
      <PaymentSection booking={booking} onChange={loadBooking} />
      <ContractSection booking={booking} onChange={loadBooking} />
    </>
  )

  // Staff assignment/checklist management isn't moved into this tab yet —
  // deliberately a placeholder per the redesign scope, not a dropped feature;
  // the existing StaffAssignmentsSection/ChecklistSection components still
  // exist and still work, they're just not wired into this drawer right now.
  const teamTab = (
    <div className="flex flex-col items-center justify-center text-center py-12 px-4">
      <Users2 className="w-10 h-10 text-gold mb-3" />
      <h3 className="text-base font-semibold text-wine mb-1">Coming soon</h3>
      <p className="text-sm text-text-muted max-w-sm">Team assignment and checklist management will live here.</p>
    </div>
  )

  const tabContent = { details: detailsTab, menu: menuTab, payments: paymentsTab, team: teamTab }[activeTab]

  const deleteModal = (
    <Modal
      open={deleteOpen}
      onClose={() => setDeleteOpen(false)}
      title="Delete Booking"
      footer={
        <>
          <Button variant="secondary" onClick={() => setDeleteOpen(false)} disabled={deleting}>
            Cancel
          </Button>
          <Button variant="danger" onClick={handleDelete} disabled={deleting}>
            {deleting ? 'Deleting…' : 'Delete'}
          </Button>
        </>
      }
    >
      <p className="text-sm text-text-dark">
        Are you sure you want to delete booking <strong>{booking.booking_code}</strong> for{' '}
        <strong>{booking.clients?.name}</strong>? This will permanently remove the booking and all
        associated payments, menu items, staff assignments, checklists, and updates. This action
        cannot be undone.
      </p>
    </Modal>
  )

  if (variant === 'page') {
    return (
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
          <div>
            <Link to="/admin/bookings" className="inline-flex items-center gap-1 text-sm text-wine hover:underline mb-2">
              Back to bookings
            </Link>
            <div className="flex items-center gap-3 flex-wrap">
              <h1 className="font-heading text-2xl font-bold text-wine">{booking.booking_code}</h1>
              <StatusBadge status={booking.status} />
            </div>
            <p className="text-sm text-text-muted mt-1">
              {booking.clients?.name} · {booking.event_type} · {formatDate(booking.event_date)}
              {booking.event_time ? ` · ${formatTime(booking.event_time)}` : ''}
            </p>
          </div>
        </div>
        <div className="flex gap-4 border-b border-gold/10 overflow-x-auto">
          {TABS.map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveTab(tab.key)}
              className={cn(
                'min-h-11 px-1 pb-2 -mb-px border-b-2 text-sm font-medium whitespace-nowrap transition-colors',
                activeTab === tab.key ? 'border-wine text-wine' : 'border-transparent text-text-muted hover:text-wine'
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>
        <div className="space-y-6">{tabContent}</div>
        {deleteModal}
      </div>
    )
  }

  return (
    <div className="flex flex-col h-full">
      <div className="shrink-0 border-b border-gold/10 px-4 py-3 bg-warm-white sticky top-0 z-10">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="font-heading text-lg font-bold text-wine truncate">{booking.clients?.name ?? 'Client'}</h2>
              <StatusBadge status={booking.status} />
            </div>
            <p className="text-sm text-text-muted truncate">
              {booking.event_type} · {formatDate(booking.event_date)}
              {booking.event_time ? ` · ${formatTime(booking.event_time)}` : ''}
            </p>
          </div>
          <button
            type="button"
            onClick={requestClose}
            aria-label="Close"
            className="shrink-0 inline-flex items-center justify-center w-11 h-11 rounded-lg text-text-muted hover:bg-cream transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="flex gap-4 mt-2 overflow-x-auto">
          {TABS.map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveTab(tab.key)}
              className={cn(
                'min-h-11 px-1 pb-2 -mb-px border-b-2 text-sm font-medium whitespace-nowrap transition-colors',
                activeTab === tab.key ? 'border-wine text-wine' : 'border-transparent text-text-muted hover:text-wine'
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-6">{tabContent}</div>

      <div className="shrink-0 border-t border-gold/10 px-4 py-3 bg-warm-white flex min-[860px]:justify-end">
        <Button variant="secondary" onClick={requestClose} className="w-full min-[860px]:w-auto">
          Close
        </Button>
      </div>

      {deleteModal}
    </div>
  )
}
