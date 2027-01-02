import { forwardRef, useCallback, useEffect, useImperativeHandle, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { X, Pencil, Trash2 } from 'lucide-react'
import { supabase } from '../../../lib/supabase'
import { useToast } from '../../../hooks/useToast'
import Card from '../../ui/Card'
import Button from '../../ui/Button'
import Spinner from '../../ui/Spinner'
import StatusBadge from '../../ui/StatusBadge'
import Field from '../../ui/Field'
import Modal from '../../ui/Modal'
import BookingForm from '../BookingForm'
import { cn, formatDate, formatTime, formatCurrency } from '../../../lib/utils'
import { LECHON_NOTE, KIDS_EVENT_TYPES, BOOKING_STATUSES, SERVICE_TYPE_LABELS, MENU_PACKAGE_DISPLAY_LABELS } from '../../../lib/constants'
import { calculateBookingQuote, splitBookingFormValues, syncKidsMenuItems } from '../../../lib/bookings'
import MenuSection from './MenuSection'
import FreebiesSection from './FreebiesSection'
import PaymentSection from './PaymentSection'
import ContractSection from './ContractSection'
import UpdatesTimeline from './UpdatesTimeline'
import ChangeRequestsSection from './ChangeRequestsSection'
import ClientPortalCard from './ClientPortalCard'
import WeddingPortalCard from './WeddingPortalCard'
import EventCheckinQRCard from './EventCheckinQRCard'
import StaffAssignmentsSection from './StaffAssignmentsSection'
import ChecklistSection from './ChecklistSection'
import OpsChecklistSection from './OpsChecklistSection'

const TABS = [
  { key: 'details', label: 'Details' },
  { key: 'menu', label: 'Menu' },
  { key: 'payments', label: 'Payments' },
  { key: 'team', label: 'Team' },
  { key: 'ops', label: 'Ops Checklist' },
]

const EDIT_FORM_ID = 'booking-edit-form'

const STATUS_OPTIONS = BOOKING_STATUSES.map((s) => ({ value: s, label: s.charAt(0).toUpperCase() + s.slice(1) }))

// Shared by the full booking detail page and the booking modal opened from
// the bookings list / notification bell / a direct /admin/bookings/:id link.
// `ref` exposes `requestClose()` so the modal wrapper can route backdrop
// clicks through the same unsaved-changes check the header X / footer Close
// / Escape key use — the dirty state only lives in here.
const BookingDetailContent = forwardRef(function BookingDetailContent(
  { bookingId, variant = 'page', startInEditMode = false, onClose, onDeleted },
  ref
) {
  const navigate = useNavigate()
  const { showToast } = useToast()
  const [booking, setBooking] = useState(null)
  const [loading, setLoading] = useState(true)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [activeTab, setActiveTab] = useState('details')
  const [mode, setMode] = useState(startInEditMode ? 'edit' : 'view')
  const [savingEdit, setSavingEdit] = useState(false)
  const [editDirty, setEditDirty] = useState(false)
  const [statusSaving, setStatusSaving] = useState(false)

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
    setMode(startInEditMode ? 'edit' : 'view')
    setEditDirty(false)
    loadBooking().finally(() => {
      if (!cancelled) setLoading(false)
    })
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loadBooking])

  const requestClose = useCallback(() => {
    if (mode === 'edit' && editDirty && !window.confirm('May mga hindi pa na-save na pagbabago. Isara pa rin?')) {
      return
    }
    if (onClose) onClose()
    else navigate('/admin/bookings')
  }, [mode, editDirty, onClose, navigate])

  useImperativeHandle(ref, () => ({ requestClose }), [requestClose])

  useEffect(() => {
    if (variant !== 'modal') return undefined
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') requestClose()
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [variant, requestClose])

  const requestTabChange = (key) => {
    if (key === activeTab) return
    if (mode === 'edit' && editDirty && !window.confirm('May mga hindi pa na-save na pagbabago. Lilipat pa rin?')) {
      return
    }
    setMode('view')
    setActiveTab(key)
  }

  const handleEnterEdit = () => {
    setActiveTab('details')
    setMode('edit')
  }

  const handleCancelEdit = () => {
    if (editDirty && !window.confirm('May mga hindi pa na-save na pagbabago. Ikansela pa rin?')) {
      return
    }
    setMode('view')
  }

  const handleSaveEdit = async (values) => {
    setSavingEdit(true)
    const { clientFields, bookingFields } = splitBookingFormValues(values, {
      wasContractSigned: booking.contract_signed,
    })

    const { error: clientError } = await supabase.from('clients').update(clientFields).eq('id', booking.client_id)
    if (clientError) {
      showToast(clientError.message, 'error')
      setSavingEdit(false)
      return false
    }

    const { error: bookingError } = await supabase.from('bookings').update(bookingFields).eq('id', booking.id)
    if (bookingError) {
      showToast(bookingError.message, 'error')
      setSavingEdit(false)
      return false
    }

    await syncKidsMenuItems(booking.id, bookingFields.event_type, bookingFields.kids_menu)

    setSavingEdit(false)
    showToast('Booking updated.')
    setMode('view')
    await loadBooking()
  }

  const handleStatusChange = async (newStatus) => {
    setStatusSaving(true)
    const { error } = await supabase.from('bookings').update({ status: newStatus }).eq('id', booking.id)
    setStatusSaving(false)

    if (error) {
      showToast(error.message, 'error')
      return
    }

    showToast('Status updated.')
    await loadBooking()
  }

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

  const editDefaultValues = {
    name: booking.clients?.name ?? '',
    phone: booking.clients?.phone ?? '',
    email: booking.clients?.email ?? '',
    address: booking.clients?.address ?? '',
    services: booking.services ?? ['catering'],
    event_type: booking.event_type,
    event_date: booking.event_date,
    event_time: booking.event_time ? booking.event_time.slice(0, 5) : '',
    venue: booking.venue ?? '',
    venue_pin_location: booking.venue_pin_location ?? '',
    venue_access_time: booking.venue_access_time ?? '',
    venue_contact_number: booking.venue_contact_number ?? '',
    event_motif: booking.event_motif ?? '',
    pax: booking.pax ?? '',
    num_adults: booking.num_adults ?? '',
    num_kids: booking.num_kids ?? '',
    kids_menu: booking.kids_menu ?? [],
    special_requests: booking.special_requests ?? '',
    menu_confirmed: booking.menu_confirmed,
    contract_signed: booking.contract_signed,
    service_hours: booking.service_hours,
    lechon_chopping: booking.lechon_chopping,
    total_amount: booking.total_amount,
    reservation_fee: booking.reservation_fee,
    notes: booking.notes ?? '',
    package_tier: booking.package_tier ?? '',
    captain_id: booking.captain_id ?? '',
    buffet_time: booking.buffet_time ? booking.buffet_time.slice(0, 5) : '',
  }

  const detailsViewContent = (
    <>
      <Card title="Client Information">
        <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3 text-sm">
          <Field label="Name" value={booking.clients?.name || '—'} />
          <Field label="Phone" value={booking.clients?.phone || '—'} />
          <Field label="Email" value={booking.clients?.email || '—'} />
          <Field label="Address" value={booking.clients?.address || '—'} />
        </dl>
      </Card>

      <Card title="Event Details">
        <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3 text-sm">
          <Field label="Event Type" value={booking.event_type} />
          <Field label="Date" value={formatDate(booking.event_date)} />
          <Field label="Time" value={booking.event_time ? formatTime(booking.event_time) : '—'} />
          <Field label="Event Motif" value={booking.event_motif || '—'} />
          <Field label="Pax" value={booking.pax ?? '—'} />
          <Field label="Service Hours" value={booking.service_hours ?? 0} />
          <Field
            label="Services"
            value={(booking.services ?? ['catering']).map((s) => SERVICE_TYPE_LABELS[s] ?? s).join(', ')}
          />
          <Field label="Package Tier" value={booking.package_tier || '—'} />
          {booking.menu_package && (
            <Field
              label="Menu Package (quoting)"
              value={MENU_PACKAGE_DISPLAY_LABELS[booking.menu_package] ?? booking.menu_package}
            />
          )}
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
                <dt>{MENU_PACKAGE_DISPLAY_LABELS[booking.menu_package] ?? booking.menu_package}</dt>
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

      <Card title="Logistics">
        <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3 text-sm">
          <Field label="Captain" value={booking.captain?.name || 'Unassigned'} />
          {hasCatering && (
            <Field label="Buffet Ready Time" value={booking.buffet_time ? formatTime(booking.buffet_time) : '—'} />
          )}
        </dl>
      </Card>

      <Card title="Internal Notes">
        <p className="text-xs text-text-muted mb-2">Admin only — never shown to the client.</p>
        <p className="text-sm text-text-dark whitespace-pre-wrap">{booking.notes || '—'}</p>
      </Card>

      <FreebiesSection booking={booking} onChange={loadBooking} />
      <ClientPortalCard booking={booking} />
      <WeddingPortalCard booking={booking} />
      <EventCheckinQRCard booking={booking} />
      <UpdatesTimeline bookingId={booking.id} />
      <ChangeRequestsSection bookingId={booking.id} />

      <div className="pt-2">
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
    </>
  )

  const detailsEditContent = (
    <BookingForm
      embedded
      formId={EDIT_FORM_ID}
      defaultValues={editDefaultValues}
      onSubmit={handleSaveEdit}
      submitting={savingEdit}
      onDirtyChange={setEditDirty}
    />
  )

  const detailsTab = mode === 'edit' ? detailsEditContent : detailsViewContent

  const menuTab = hasCatering ? (
    <MenuSection booking={booking} menuConfirmed={booking.menu_confirmed} onChange={loadBooking} />
  ) : (
    <p className="text-sm text-text-muted">This booking doesn't include catering, so there's no menu to confirm.</p>
  )

  const paymentsTab = (
    <>
      <PaymentSection booking={booking} onChange={loadBooking} />
      <ContractSection booking={booking} onChange={loadBooking} />
    </>
  )

  const teamTab = (
    <>
      <StaffAssignmentsSection bookingId={booking.id} />
      <ChecklistSection bookingId={booking.id} />
    </>
  )

  const opsTab = <OpsChecklistSection booking={booking} />

  const tabContent = { details: detailsTab, menu: menuTab, payments: paymentsTab, team: teamTab, ops: opsTab }[
    activeTab
  ]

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

  const statusSelect = (
    <select
      value={booking.status}
      disabled={statusSaving}
      onChange={(e) => handleStatusChange(e.target.value)}
      aria-label="Booking status"
      className="min-h-11 rounded-lg border border-gold/30 bg-warm-white px-2 text-sm text-text-dark focus:outline-none focus:ring-2 focus:ring-wine/30 focus:border-wine disabled:opacity-60"
    >
      {STATUS_OPTIONS.map((opt) => (
        <option key={opt.value} value={opt.value}>
          {opt.label}
        </option>
      ))}
    </select>
  )

  const tabsRow = (
    <div className="flex gap-4 overflow-x-auto">
      {TABS.map((tab) => (
        <button
          key={tab.key}
          type="button"
          onClick={() => requestTabChange(tab.key)}
          className={cn(
            'min-h-11 px-1 pb-2 -mb-px border-b-2 text-sm font-medium whitespace-nowrap transition-colors',
            activeTab === tab.key ? 'border-wine text-wine' : 'border-transparent text-text-muted hover:text-wine'
          )}
        >
          {tab.label}
        </button>
      ))}
    </div>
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
          <div className="flex items-center gap-2">
            {statusSelect}
            {mode === 'view' ? (
              <Button variant="secondary" onClick={handleEnterEdit}>
                <Pencil className="w-4 h-4" />
                Edit booking
              </Button>
            ) : (
              <>
                <Button variant="secondary" onClick={handleCancelEdit} disabled={savingEdit}>
                  Cancel
                </Button>
                <Button type="submit" form={EDIT_FORM_ID} disabled={savingEdit}>
                  {savingEdit ? 'Saving…' : 'Save changes'}
                </Button>
              </>
            )}
          </div>
        </div>
        {tabsRow}
        <div className="space-y-6">{tabContent}</div>
        {deleteModal}
      </div>
    )
  }

  return (
    <div className="flex flex-col flex-1 min-h-0">
      <div className="shrink-0 border-b border-gold/10 px-4 py-3 bg-warm-white">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="font-heading text-lg font-bold text-wine truncate">{booking.clients?.name ?? 'Client'}</h2>
              <span className="text-xs text-text-muted">{booking.booking_code}</span>
            </div>
            <p className="text-sm text-text-muted truncate">
              {booking.event_type} · {formatDate(booking.event_date)}
              {booking.event_time ? ` · ${formatTime(booking.event_time)}` : ''}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {statusSelect}
            {mode === 'view' ? (
              <Button variant="secondary" size="sm" onClick={handleEnterEdit}>
                <Pencil className="w-4 h-4" />
                Edit booking
              </Button>
            ) : (
              <>
                <Button variant="secondary" size="sm" onClick={handleCancelEdit} disabled={savingEdit}>
                  Cancel
                </Button>
                <Button size="sm" type="submit" form={EDIT_FORM_ID} disabled={savingEdit}>
                  {savingEdit ? 'Saving…' : 'Save changes'}
                </Button>
              </>
            )}
            <button
              type="button"
              onClick={requestClose}
              aria-label="Close"
              className="inline-flex items-center justify-center w-11 h-11 rounded-lg text-text-muted hover:bg-cream transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>
        <div className="mt-2">{tabsRow}</div>
      </div>

      <div className="flex-auto min-h-0 overflow-y-auto overscroll-contain p-4 space-y-6">{tabContent}</div>

      <div className="shrink-0 border-t border-gold/10 px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] bg-warm-white flex justify-end">
        <Button variant="secondary" onClick={requestClose}>
          Close
        </Button>
      </div>

      {deleteModal}
    </div>
  )
})

export default BookingDetailContent
