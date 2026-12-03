import { useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { useFormDraft } from '../../../hooks/useFormDraft'
import Button from '../../ui/Button'
import Input from '../../ui/Input'
import Select from '../../ui/Select'
import Textarea from '../../ui/Textarea'
import Modal from '../../ui/Modal'
import { PAYMENT_TYPES, PAYMENT_METHODS, PAYMENT_TYPE_LABELS } from '../../../lib/constants'

const PAYMENT_TYPE_OPTIONS = PAYMENT_TYPES.map((value) => ({ value, label: PAYMENT_TYPE_LABELS[value] }))

const BASE_DEFAULTS = {
  amount: '',
  payment_type: PAYMENT_TYPES[0],
  payment_method: PAYMENT_METHODS[0],
  reference_number: '',
  notes: '',
}

// Shared by PaymentSection (the booking drawer's Payment Summary card) and
// the Pipeline board (dropping a card on Reserved/Fully Paid) — same form,
// same "insert a real payment row, let the DB trigger recalc the balance"
// rule either way, just with different prefilled defaults.
export default function RecordPaymentModal({ open, onClose, onSave, saving, bookingId, defaultValues }) {
  const form = useForm({ defaultValues: { ...BASE_DEFAULTS, ...defaultValues } })
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = form

  const { restoreDraft, clearDraft } = useFormDraft(form, `draft:payment-${bookingId}`)

  useEffect(() => {
    if (!open) return
    reset({ ...BASE_DEFAULTS, ...defaultValues })
    restoreDraft()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, reset])

  const handleFormSubmit = handleSubmit(async (values) => {
    const result = await onSave(values)
    if (result !== false) clearDraft()
  })

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Record Payment"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button onClick={handleFormSubmit} disabled={saving}>
            {saving ? 'Saving…' : 'Record Payment'}
          </Button>
        </>
      }
    >
      <form className="space-y-4" onSubmit={handleFormSubmit}>
        <Input
          label="Amount (₱)"
          type="number"
          min="0.01"
          step="0.01"
          error={errors.amount?.message}
          {...register('amount', {
            required: 'Amount is required',
            valueAsNumber: true,
            min: { value: 0.01, message: 'Must be greater than 0' },
          })}
        />
        <Select label="Payment Type" options={PAYMENT_TYPE_OPTIONS} {...register('payment_type', { required: true })} />
        <Select label="Payment Method" options={PAYMENT_METHODS} {...register('payment_method', { required: true })} />
        <Input label="Reference Number" {...register('reference_number')} />
        <Textarea label="Notes" {...register('notes')} />
      </form>
    </Modal>
  )
}
