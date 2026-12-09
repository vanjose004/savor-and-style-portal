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

/**
 * Builds on getPaymentSummary() with the three contractual payment
 * milestones (Reservation Fee, Additional Downpayment, Balance) and whether
 * each has actually been paid, based on the same `totalPaid` figure — so the
 * printed contract, the Statement of Account, and the client portal always
 * agree on which milestones are cleared.
 *
 * The Reservation Fee and the 50% Downpayment are both contract *terms*
 * (flat amounts from the agreed schedule), not separate running totals —
 * the Reservation Fee is part of, not additional to, the 50% Downpayment.
 * "Additional Downpayment" is simply what's left of that 50% after the
 * reservation fee, so Reservation + Additional Downpayment always equals
 * the 50% Downpayment target, and all three milestones always sum to the
 * total contract cost.
 */
export function getPaymentMilestones(booking, payments = []) {
  const summary = getPaymentSummary(booking, payments)
  const reservationFee = Number(booking?.reservation_fee) || 0
  const downpaymentTarget = summary.totalAmount * 0.5
  const additionalDownpayment = Math.max(downpaymentTarget - reservationFee, 0)
  const balanceAtEvent = Math.max(summary.totalAmount - downpaymentTarget, 0)

  const milestones = [
    {
      key: 'reservation',
      label: 'Reservation Fee',
      amount: reservationFee,
      due: 'Upon signing this contract',
      paid: summary.totalPaid >= reservationFee,
    },
    {
      key: 'downpayment',
      label: 'Additional Downpayment',
      amount: additionalDownpayment,
      due: '2–3 weeks before the event',
      paid: summary.totalPaid >= downpaymentTarget,
    },
    {
      key: 'balance',
      label: 'Balance',
      amount: balanceAtEvent,
      due: 'On or before the event day',
      paid: summary.remainingBalance <= 0,
    },
  ]

  return { ...summary, reservationFee, downpaymentTarget, additionalDownpayment, balanceAtEvent, milestones }
}

/**
 * A negative `remainingBalance` means the client has overpaid — showing
 * that as e.g. "-₱1,000.00" reads as a debt, the opposite of what it means.
 * Callers should render `label` next to their own currency formatter
 * applied to `amount` (always non-negative), e.g.
 * `formatPeso(getRemainingBalanceDisplay(remainingBalance).amount)`.
 */
export function getRemainingBalanceDisplay(remainingBalance) {
  if (remainingBalance < 0) {
    return { label: 'Overpaid / Credit', amount: Math.abs(remainingBalance) }
  }
  return { label: 'Remaining Balance', amount: remainingBalance }
}
