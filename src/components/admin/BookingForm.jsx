import { useEffect, useState } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { Link } from 'react-router-dom'
import { useFormDraft } from '../../hooks/useFormDraft'
import { supabase } from '../../lib/supabase'
import Card from '../ui/Card'
import Input from '../ui/Input'
import Select from '../ui/Select'
import Textarea from '../ui/Textarea'
import Button from '../ui/Button'
import {
  EVENT_TYPES,
  BOOKING_STATUSES,
  RESERVATION_FEE,
  DEFAULT_SERVICE_HOURS,
  LECHON_CHOPPING_FEE,
  KIDS_EVENT_TYPES,
  DEFAULT_KIDS_MENU,
  SERVICE_TYPES,
  SERVICE_TYPE_LABELS,
  PACKAGE_TIERS,
  STAFF_ROLE_LABELS,
} from '../../lib/constants'

const STATUS_OPTIONS = BOOKING_STATUSES.map((s) => ({
  value: s,
  label: s.charAt(0).toUpperCase() + s.slice(1),
}))

const CHECKBOX_CLASS = 'rounded border-gold/40 text-wine focus:ring-2 focus:ring-wine/30'

// `embedded` is used when this form is rendered inside the booking detail
// modal's edit mode rather than its own page (BookingEdit.jsx/BookingNew.jsx):
// it drops the internal Cancel/Submit footer (the modal supplies its own
// sticky Cancel/Save changes buttons, wired to this form via `formId`) and
// drops the Status field (the modal's header has its own always-visible,
// immediately-saving Status select — keeping both would mean two controls
// racing to write the same column).
export default function BookingForm({
  defaultValues,
  onSubmit,
  submitting,
  submitLabel = 'Save Booking',
  draftKey,
  embedded = false,
  formId,
  onDirtyChange,
}) {
  const form = useForm({
    defaultValues: {
      name: '',
      phone: '',
      email: '',
      address: '',
      services: ['catering'],
      event_type: EVENT_TYPES[0],
      event_date: '',
      event_time: '',
      venue: '',
      venue_pin_location: '',
      venue_access_time: '',
      venue_contact_number: '',
      event_motif: '',
      pax: '',
      num_adults: '',
      num_kids: '',
      kids_menu: DEFAULT_KIDS_MENU,
      special_requests: '',
      status: 'pending',
      menu_confirmed: false,
      contract_signed: false,
      service_hours: DEFAULT_SERVICE_HOURS,
      lechon_chopping: false,
      total_amount: '',
      reservation_fee: RESERVATION_FEE,
      notes: '',
      package_tier: '',
      captain_id: '',
      buffet_time: '',
      ...defaultValues,
    },
  })
  const {
    register,
    handleSubmit,
    control,
    formState: { errors, isDirty },
  } = form

  const { restoreDraft, clearDraft } = useFormDraft(form, draftKey ?? 'unused', { enabled: Boolean(draftKey) })
  const [staffOptions, setStaffOptions] = useState([])

  useEffect(() => {
    restoreDraft()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    supabase
      .from('staff')
      .select('id, name, role')
      .eq('is_active', true)
      .order('name')
      .then(({ data, error }) => {
        if (!error) setStaffOptions(data ?? [])
      })
  }, [])

  useEffect(() => {
    onDirtyChange?.(isDirty)
  }, [isDirty, onDirtyChange])

  const eventType = useWatch({ control, name: 'event_type' })
  const showKidsFields = KIDS_EVENT_TYPES.includes(eventType)
  const services = useWatch({ control, name: 'services' })
  const hasCatering = Array.isArray(services) && services.includes('catering')

  const handleFormSubmit = handleSubmit(async (values) => {
    // `status` is always present in react-hook-form's values (it's part of
    // this hook's own `defaultValues` baseline above) even when `embedded`
    // never registers an input for it — react-hook-form includes every
    // defaultValues key in the submitted data regardless of registration.
    // splitBookingFormValues() only forwards `status` when it's not
    // `undefined`, so leaving the baseline `'pending'` in here would silently
    // revert a confirmed/completed booking's status on every embedded save.
    // Delete it so an embedded submit can never carry a status at all — only
    // the modal header's own Status select writes that column.
    const payload = embedded ? { ...values, status: undefined } : values
    const result = await onSubmit(payload)
    if (result !== false) clearDraft()
  })

  return (
    <form id={formId} onSubmit={handleFormSubmit} className="space-y-6">
      <Card title="Client Information">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Input
            label="Client Name"
            error={errors.name?.message}
            {...register('name', { required: 'Client name is required' })}
          />
          <Input label="Phone" {...register('phone')} />
          <Input label="Email" type="email" {...register('email')} />
          <Input label="Address" {...register('address')} />
        </div>
      </Card>

      <Card title="Services">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          {SERVICE_TYPES.map((type) => (
            <label key={type} className="flex items-center gap-2 text-sm font-medium text-text-dark min-h-11">
              <input
                type="checkbox"
                className={CHECKBOX_CLASS}
                value={type}
                {...register('services', { validate: (value) => (value?.length ?? 0) > 0 || 'Select at least one service' })}
              />
              {SERVICE_TYPE_LABELS[type]}
            </label>
          ))}
        </div>
        {errors.services && <p className="text-xs text-danger mt-2">{errors.services.message}</p>}
      </Card>

      <Card title="Event Details">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Select
            label="Event Type"
            options={EVENT_TYPES}
            error={errors.event_type?.message}
            {...register('event_type', { required: 'Event type is required' })}
          />
          <Input
            label="Event Date"
            type="date"
            error={errors.event_date?.message}
            {...register('event_date', { required: 'Event date is required' })}
          />
          <Input label="Event Time" type="time" {...register('event_time')} />
          <Input label="Event Motif" placeholder="e.g. Rustic Garden" {...register('event_motif')} />
          <Input label="Number of Pax" type="number" min="0" {...register('pax', { valueAsNumber: true })} />
          {!embedded && <Select label="Status" options={STATUS_OPTIONS} {...register('status')} />}
          <Select
            label="Package Tier"
            placeholder="Not set"
            options={PACKAGE_TIERS}
            {...register('package_tier')}
          />
          {showKidsFields && (
            <>
              <Input
                label="Number of Adults"
                type="number"
                min="0"
                {...register('num_adults', { valueAsNumber: true })}
              />
              <Input
                label="Number of Kids"
                type="number"
                min="0"
                {...register('num_kids', { valueAsNumber: true })}
              />
            </>
          )}
        </div>
        <div className="mt-4">
          <Textarea label="Special Requests" {...register('special_requests')} />
        </div>
      </Card>

      {showKidsFields && (
        <Card title="Kids Menu">
          <p className="text-xs text-text-muted mb-3">
            Tick items to include for this kids event. Shown on the booking detail page, client portal, and Booking
            Form PDF.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {DEFAULT_KIDS_MENU.map((item) => (
              <label key={item} className="flex items-center gap-2 text-sm text-text-dark">
                <input type="checkbox" className={CHECKBOX_CLASS} value={item} {...register('kids_menu')} />
                {item}
              </label>
            ))}
          </div>
        </Card>
      )}

      <Card title="Venue Information">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Input label="Venue Name" {...register('venue')} />
          <Input label="Venue Contact Number" {...register('venue_contact_number')} />
          <Input
            label="Venue Pin Location"
            placeholder="Google Maps link or address"
            {...register('venue_pin_location')}
          />
          <Input label="Venue Access Time" placeholder="e.g. 8:00 AM" {...register('venue_access_time')} />
        </div>
      </Card>

      <Card title="Service & Menu">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
          <Input
            label="Service Hours"
            type="number"
            min="0"
            {...register('service_hours', { valueAsNumber: true })}
          />
          <label className="flex items-center gap-2 text-sm font-medium text-text-dark pb-2">
            <input type="checkbox" className={CHECKBOX_CLASS} {...register('lechon_chopping')} />
            Client Has Lechon (adds ₱{LECHON_CHOPPING_FEE} chopping fee note)
          </label>
          {hasCatering && (
            <label className="flex items-center gap-2 text-sm font-medium text-text-dark pb-2">
              <input type="checkbox" className={CHECKBOX_CLASS} {...register('menu_confirmed')} />
              Menu Confirmed
            </label>
          )}
          <Select
            label="Captain"
            placeholder="Unassigned"
            options={staffOptions.map((s) => ({ value: s.id, label: `${s.name} (${STAFF_ROLE_LABELS[s.role] ?? s.role})` }))}
            {...register('captain_id')}
          />
          {hasCatering && <Input type="time" label="Buffet Ready Time" {...register('buffet_time')} />}
        </div>
      </Card>

      <Card title="Payment & Contract">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
          <Input
            label="Total Contract Amount (₱)"
            type="number"
            min="0"
            step="0.01"
            error={errors.total_amount?.message}
            {...register('total_amount', {
              required: 'Total amount is required',
              valueAsNumber: true,
              min: { value: 0, message: 'Must be 0 or greater' },
            })}
          />
          <Input
            label="Reservation Fee (₱)"
            type="number"
            min="0"
            step="0.01"
            {...register('reservation_fee', { valueAsNumber: true })}
          />
          <label className="flex items-center gap-2 text-sm font-medium text-text-dark pb-2">
            <input type="checkbox" className={CHECKBOX_CLASS} {...register('contract_signed')} />
            Contract Signed
          </label>
        </div>
      </Card>

      <Card title="Internal Notes">
        <Textarea label="Notes (admin only — never shown to client)" {...register('notes')} />
      </Card>

      {!embedded && (
        <div className="flex justify-end gap-3">
          <Button as={Link} to="/admin/bookings" variant="secondary">
            Cancel
          </Button>
          <Button type="submit" disabled={submitting}>
            {submitting ? 'Saving…' : submitLabel}
          </Button>
        </div>
      )}
    </form>
  )
}
