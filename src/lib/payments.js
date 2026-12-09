import { nowInManila } from '../config/season'

function normalize(text) {
  return (text ?? '').toString().trim().toLowerCase()
}

/**
 * The single source of truth for "how much has this booking actually been
 * paid, and what's the state of its account" — used by the printed Booking
 * Form & Contract, the client portal's Payment Status card, and (indirectly,
 * since it should always agree) the admin Payments tab.
 *
 * Sums `payments` directly rather than trusting `booking.balance` — the two
 * should always match (a DB trigger keeps `bookings.balance` in sync with
 * `total_amount - sum(payments.amount)` on every payment insert/update/
 * delete), but computing from the actual rows is the more defensible
 * "single source of truth" and doesn't depend on that trigger having fired.
 *
 * Every row in `payments` is a received payment by construction — the table
 * has no status/verified column, and `amount` has a DB check constraint
 * (`amount > 0`), so a pending or refunded/negative payment can't exist as a
 * row at all. Nothing here filters for "confirmed" because everything is.
 *
 * `balanceDueDate` is `booking.event_date` — the contract's own Term #2
 * table already states the full balance is due "on or before the event
 * day," so this reuses that existing rule instead of a new stored due_date.
 */
export function getPaymentSummary(booking, payments = []) {
  const totalAmount = Number(booking?.total_amount) || 0
  const sortedPayments = [...payments].sort((a, b) => new Date(a.paid_at) - new Date(b.paid_at))
  const totalPaid = sortedPayments.reduce((sum, p) => sum + (Number(p.amount) || 0), 0)
  const remainingBalance = totalAmount - totalPaid

  const status = totalPaid <= 0 ? 'UNPAID' : remainingBalance > 0 ? 'PARTIAL' : 'FULLY PAID'

  const paymentMethods = new Set(sortedPayments.map((p) => normalize(p.payment_method)))

  const balanceDueDate = booking?.event_date ?? null
  const overdue =
    remainingBalance > 0 && Boolean(balanceDueDate) && nowInManila() > new Date(`${balanceDueDate}T23:59:59`)

  return {
    totalAmount,
    totalPaid,
    remainingBalance,
    status,
    paymentMethods,
    balanceDueDate,
    overdue,
    payments: sortedPayments,
  }
}
