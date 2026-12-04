import { useEffect, useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  TouchSensor,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
} from '@dnd-kit/core'
import { Users } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { useToast } from '../../hooks/useToast'
import { useIsMobile } from '../../hooks/useIsMobile'
import Badge from '../../components/ui/Badge'
import Modal from '../../components/ui/Modal'
import Button from '../../components/ui/Button'
import Spinner from '../../components/ui/Spinner'
import ErrorBanner from '../../components/ui/ErrorBanner'
import RecordPaymentModal from '../../components/admin/booking-detail/RecordPaymentModal'
import { cn, formatCurrency, formatShortDate, getPaymentProgress } from '../../lib/utils'
import { RESERVATION_FEE, SERVICE_TYPE_LABELS } from '../../lib/constants'

// Pipeline stage is derived, never stored — it always reflects the
// booking's real status/payments/menu state instead of a separate value
// that could drift out of sync with reality. Cancelled is included as a
// real column (not just a floating drop target) so a cancelled booking
// still has a home on the board instead of disappearing.
const STAGES = [
  { key: 'inquiry', label: 'Inquiry' },
  { key: 'reserved', label: 'Reserved' },
  { key: 'confirmed', label: 'Confirmed' },
  { key: 'menu_final', label: 'Menu Final' },
  { key: 'fully_paid', label: 'Fully Paid' },
  { key: 'done', label: 'Done' },
  { key: 'cancelled', label: 'Cancelled' },
]

function hasCatering(booking) {
  return (booking.services ?? ['catering']).includes('catering')
}

function getStage(booking) {
  if (booking.status === 'cancelled') return 'cancelled'
  if (booking.status === 'completed') return 'done'
  if (booking.status === 'pending') return (booking.payments?.length ?? 0) > 0 ? 'reserved' : 'inquiry'
  // status === 'confirmed'
  if (Number(booking.balance) <= 0) return 'fully_paid'
  if (hasCatering(booking) && booking.menu_confirmed) return 'menu_final'
  return 'confirmed'
}

function PipelineCardContent({ booking }) {
  return (
    <>
      <p className="text-sm font-semibold text-text-dark truncate">{booking.clients?.name ?? 'Unknown client'}</p>
      <p className="text-xs text-text-muted mt-0.5">{formatShortDate(booking.event_date)}</p>
      <div className="flex items-center justify-between mt-2 text-xs">
        <span className="flex items-center gap-1 text-text-muted">
          <Users className="w-3 h-3" />
          {booking.pax ?? '—'} pax
        </span>
        {Number(booking.balance) > 0 && (
          <span className="font-medium text-danger">{formatCurrency(booking.balance)}</span>
        )}
      </div>
      <div className="flex flex-wrap gap-1 mt-1.5">
        {(booking.services ?? ['catering']).map((service) => (
          <Badge key={service} color="gold" className="text-[10px] px-1.5 py-0.5">
            {SERVICE_TYPE_LABELS[service] ?? service}
          </Badge>
        ))}
      </div>
    </>
  )
}

function MoveToSelect({ booking, effectiveStage, onMove }) {
  return (
    <select
      value=""
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
      onChange={(e) => {
        if (e.target.value) onMove(booking, e.target.value)
        e.target.value = ''
      }}
      className="touch-auto w-full mt-2 min-h-11 text-xs border border-gold/30 rounded-lg px-2 bg-cream/60 text-text-muted focus:outline-none focus:ring-2 focus:ring-wine/30"
    >
      <option value="">Move to…</option>
      {STAGES.filter((s) => s.key !== effectiveStage).map((s) => (
        <option key={s.key} value={s.key}>
          {s.label}
        </option>
      ))}
    </select>
  )
}

function PipelineCard({ booking, effectiveStage, onOpenDrawer, onMove }) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({ id: booking.id })
  const style = transform ? { transform: `translate3d(${transform.x}px, ${transform.y}px, 0)` } : undefined

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={cn(
        'touch-none bg-warm-white rounded-xl border border-gold/20 shadow-sm p-3 cursor-grab active:cursor-grabbing hover:border-wine/30 transition-colors',
        isDragging && 'opacity-40'
      )}
    >
      <div {...attributes} {...listeners} onClick={() => onOpenDrawer(booking.id)}>
        <PipelineCardContent booking={booking} />
      </div>
      <MoveToSelect booking={booking} effectiveStage={effectiveStage} onMove={onMove} />
    </div>
  )
}

function PipelineColumn({ stageKey, className, children }) {
  const { setNodeRef, isOver } = useDroppable({ id: stageKey })
  return (
    <div ref={setNodeRef} className={cn(className, isOver && 'ring-2 ring-wine/30 bg-wine/5 rounded-xl')}>
      {children}
    </div>
  )
}

export default function BookingsPipeline() {
  const { showToast } = useToast()
  const { openBookingDrawer, bookingsRefreshKey } = useOutletContext() ?? {}
  const isMobile = useIsMobile()
  const [bookings, setBookings] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(null)
  const [overrides, setOverrides] = useState({})
  const [pending, setPending] = useState(null)
  const [savingAction, setSavingAction] = useState(false)
  const [activeBooking, setActiveBooking] = useState(null)
  const [mobileStage, setMobileStage] = useState('inquiry')

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 150, tolerance: 8 } })
  )

  const load = async (silent = false) => {
    if (!silent) setLoading(true)
    if (!silent) setLoadError(null)
    const { data, error } = await supabase
      .from('bookings')
      .select('id, event_date, status, balance, menu_confirmed, total_amount, pax, services, clients(name), payments(id)')
      .order('event_date', { ascending: true })

    if (error) {
      showToast(error.message, 'error')
      if (!silent) {
        setLoadError(error.message)
        setBookings([])
      }
    } else {
      setBookings(data ?? [])
    }
    if (!silent) setLoading(false)
  }

  useEffect(() => {
    load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bookingsRefreshKey])

  const doUpdate = async (patch, bookingId) => {
    const { error } = await supabase.from('bookings').update(patch).eq('id', bookingId)
    if (error) {
      showToast(error.message, 'error')
      return false
    }
    return true
  }

  const handleDrop = (booking, targetStage) => {
    const current = getStage(booking)
    if (targetStage === current) return

    setOverrides((prev) => ({ ...prev, [booking.id]: targetStage }))
    const revert = () => setOverrides((prev) => { const next = { ...prev }; delete next[booking.id]; return next })
    const finalize = async () => { await load(true); revert() }

    if (targetStage === 'inquiry') {
      if ((booking.payments?.length ?? 0) > 0) {
        showToast("Can't move to Inquiry — this booking already has a payment recorded.", 'error')
        revert()
        return
      }
      doUpdate({ status: 'pending' }, booking.id).then((ok) => (ok ? finalize() : revert()))
      return
    }

    if (targetStage === 'confirmed') {
      doUpdate({ status: 'confirmed' }, booking.id).then((ok) => (ok ? finalize() : revert()))
      return
    }

    if (targetStage === 'menu_final') {
      if (!hasCatering(booking)) {
        showToast('This booking has no catering service — there is no menu to finalize.', 'error')
        revert()
        return
      }
      doUpdate({ menu_confirmed: true }, booking.id).then((ok) => (ok ? finalize() : revert()))
      return
    }

    if (targetStage === 'reserved') {
      setPending({
        booking,
        kind: 'payment',
        defaultValues: { amount: RESERVATION_FEE, payment_type: 'reservation_fee' },
        onCancel: revert,
        onDone: finalize,
      })
      return
    }

    if (targetStage === 'fully_paid') {
      const { remaining } = getPaymentProgress(booking.total_amount, booking.balance)
      setPending({
        booking,
        kind: 'payment',
        defaultValues: { amount: remaining, payment_type: 'balance' },
        onCancel: revert,
        onDone: finalize,
      })
      return
    }

    if (targetStage === 'done') {
      if (Number(booking.balance) > 0) {
        setPending({
          booking,
          kind: 'confirm-done',
          onCancel: revert,
          onDone: async () => {
            const ok = await doUpdate({ status: 'completed' }, booking.id)
            if (ok) await finalize()
            else revert()
          },
        })
      } else {
        doUpdate({ status: 'completed' }, booking.id).then((ok) => (ok ? finalize() : revert()))
      }
      return
    }

    if (targetStage === 'cancelled') {
      setPending({
        booking,
        kind: 'confirm-cancel',
        onCancel: revert,
        onDone: async () => {
          const ok = await doUpdate({ status: 'cancelled' }, booking.id)
          if (ok) await finalize()
          else revert()
        },
      })
    }
  }

  const handlePendingCancel = () => {
    pending?.onCancel?.()
    setPending(null)
  }

  const handlePendingPaymentSave = async (values) => {
    setSavingAction(true)
    const { error } = await supabase.from('payments').insert({
      booking_id: pending.booking.id,
      amount: values.amount,
      payment_type: values.payment_type,
      payment_method: values.payment_method,
      reference_number: values.reference_number?.trim() || null,
      notes: values.notes?.trim() || null,
    })
    setSavingAction(false)

    if (error) {
      showToast(error.message, 'error')
      return false
    }

    showToast('Payment recorded.')
    await pending.onDone()
    setPending(null)
  }

  const handlePendingConfirm = async () => {
    setSavingAction(true)
    await pending.onDone()
    setSavingAction(false)
    setPending(null)
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24">
        <Spinner className="w-8 h-8" />
      </div>
    )
  }

  const getEffectiveStage = (booking) => overrides[booking.id] ?? getStage(booking)

  const byStage = STAGES.reduce((acc, stage) => {
    acc[stage.key] = []
    return acc
  }, {})

  for (const booking of bookings) {
    byStage[getEffectiveStage(booking)].push(booking)
  }

  const renderCard = (booking) => (
    <PipelineCard
      key={booking.id}
      booking={booking}
      effectiveStage={getEffectiveStage(booking)}
      onOpenDrawer={openBookingDrawer}
      onMove={handleDrop}
    />
  )

  return (
    <div className="space-y-4">
      <div>
        <h1 className="font-heading text-2xl font-bold text-wine">Pipeline</h1>
        <p className="text-sm text-text-muted mt-1">
          Where every booking stands, derived from its status, payments, and menu. Drag a card to another stage, or
          use "Move to…" on the card.
        </p>
      </div>

      {loadError && <ErrorBanner message={loadError} onRetry={() => load()} />}

      <DndContext
        sensors={sensors}
        onDragStart={(e) => setActiveBooking(bookings.find((b) => b.id === e.active.id) ?? null)}
        onDragEnd={(e) => {
          setActiveBooking(null)
          if (!e.over) return
          const booking = bookings.find((b) => b.id === e.active.id)
          if (booking) handleDrop(booking, e.over.id)
        }}
        onDragCancel={() => setActiveBooking(null)}
      >
        {isMobile ? (
          <div>
            <div className="flex gap-1.5 overflow-x-auto pb-2 -mx-4 px-4">
              {STAGES.map((stage) => (
                <button
                  key={stage.key}
                  type="button"
                  onClick={() => setMobileStage(stage.key)}
                  className={cn(
                    'shrink-0 min-h-11 px-3 rounded-full text-xs font-medium border transition-colors whitespace-nowrap',
                    mobileStage === stage.key ? 'text-white border-wine' : 'text-text-muted border-gold/30'
                  )}
                  style={mobileStage === stage.key ? { backgroundColor: '#6B1A1A' } : undefined}
                >
                  {stage.label} · {byStage[stage.key].length}
                </button>
              ))}
            </div>
            <PipelineColumn stageKey={mobileStage} className="space-y-2 min-h-[8rem] mt-3">
              {byStage[mobileStage].length === 0 ? (
                <p className="text-xs text-text-muted italic px-1">No bookings here.</p>
              ) : (
                byStage[mobileStage].map(renderCard)
              )}
            </PipelineColumn>
          </div>
        ) : (
          <div className="flex gap-4 overflow-x-auto pb-4">
            {STAGES.map((stage) => (
              <div key={stage.key} className="w-72 shrink-0">
                <div className="flex items-center justify-between mb-2 px-1">
                  <h2 className="text-sm font-semibold text-wine">{stage.label}</h2>
                  <span className="text-xs font-medium text-text-muted bg-cream rounded-full px-2 py-0.5">
                    {byStage[stage.key].length}
                  </span>
                </div>
                <PipelineColumn stageKey={stage.key} className="space-y-2 min-h-[4rem]">
                  {byStage[stage.key].length === 0 ? (
                    <p className="text-xs text-text-muted italic px-1">No bookings here.</p>
                  ) : (
                    byStage[stage.key].map(renderCard)
                  )}
                </PipelineColumn>
              </div>
            ))}
          </div>
        )}

        <DragOverlay>
          {activeBooking && (
            <div className="bg-warm-white rounded-xl border-2 border-wine shadow-lg p-3 w-64">
              <PipelineCardContent booking={activeBooking} />
            </div>
          )}
        </DragOverlay>
      </DndContext>

      {pending?.kind === 'payment' && (
        <RecordPaymentModal
          open
          onClose={handlePendingCancel}
          onSave={handlePendingPaymentSave}
          saving={savingAction}
          bookingId={pending.booking.id}
          defaultValues={pending.defaultValues}
        />
      )}

      <Modal
        open={pending?.kind === 'confirm-done'}
        onClose={handlePendingCancel}
        title="Mark Booking as Done"
        footer={
          <>
            <Button variant="secondary" onClick={handlePendingCancel} disabled={savingAction}>
              Cancel
            </Button>
            <Button onClick={handlePendingConfirm} disabled={savingAction}>
              {savingAction ? 'Saving…' : 'Mark as Done'}
            </Button>
          </>
        }
      >
        <p className="text-sm text-text-dark">
          This booking still has a balance of{' '}
          <strong className="text-danger">{formatCurrency(pending?.booking?.balance)}</strong>. Mark it as done
          anyway?
        </p>
      </Modal>

      <Modal
        open={pending?.kind === 'confirm-cancel'}
        onClose={handlePendingCancel}
        title="Cancel Booking"
        footer={
          <>
            <Button variant="secondary" onClick={handlePendingCancel} disabled={savingAction}>
              Keep Booking
            </Button>
            <Button variant="danger" onClick={handlePendingConfirm} disabled={savingAction}>
              {savingAction ? 'Cancelling…' : 'Cancel Booking'}
            </Button>
          </>
        }
      >
        <p className="text-sm text-text-dark">
          Are you sure you want to cancel <strong>{pending?.booking?.clients?.name}</strong>'s booking?
        </p>
      </Modal>
    </div>
  )
}
