import { useEffect, useState } from 'react'
import { Receipt, CheckCircle2 } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import Spinner from '../ui/Spinner'
import EmptyState from '../ui/EmptyState'
import { formatCurrency, formatDateTime } from '../../lib/utils'
import { getPaymentSummary } from '../../lib/payments'
import { PAYMENT_TYPE_LABELS } from '../../lib/constants'

export default function PaymentStatusCard({ accessToken, booking }) {
  const [payments, setPayments] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancelled = false

    async function load() {
      setLoading(true)
      const { data, error } = await supabase.rpc('get_booking_payments_by_token', { p_access_token: accessToken })
      if (cancelled) return
      if (!error) setPayments(data ?? [])
      setLoading(false)
    }

    load()

    return () => {
      cancelled = true
    }
  }, [accessToken])

  const summary = getPaymentSummary(booking, payments)
  const paid = summary.totalPaid
  const remaining = summary.remainingBalance
  const percent = summary.totalAmount > 0 ? Math.min(Math.round((paid / summary.totalAmount) * 100), 100) : 0
  const fullyPaid = summary.status === 'FULLY PAID'

  return (
    <div className="rounded-xl bg-client-card border border-client-line p-4 sm:p-5">
      <div className="flex items-center justify-between gap-3 mb-4">
        <h2 className="font-heading text-lg font-bold text-text-dark">Payment Status</h2>
        {fullyPaid && (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-client-paid-soft text-client-green">
            <CheckCircle2 className="w-3.5 h-3.5" />
            Fully paid
          </span>
        )}
      </div>

      <div className="grid grid-cols-3 gap-4 mb-4 text-sm">
        <div>
          <p className="text-text-muted">Total</p>
          <p className="font-semibold text-text-dark">{formatCurrency(booking.total_amount)}</p>
        </div>
        <div>
          <p className="text-text-muted">Paid</p>
          <p className="font-semibold text-client-green">{formatCurrency(paid)}</p>
        </div>
        <div>
          <p className="text-text-muted">Balance</p>
          <p className="font-semibold text-client-maroon">{formatCurrency(remaining)}</p>
        </div>
      </div>

      <div className="h-2 w-full rounded-full bg-client-tile overflow-hidden">
        <div className="h-full bg-client-green rounded-full transition-all" style={{ width: `${percent}%` }} />
      </div>

      <div className="mt-5">
        {loading ? (
          <div className="flex justify-center py-6">
            <Spinner className="w-6 h-6" />
          </div>
        ) : payments.length === 0 ? (
          <EmptyState icon={Receipt} title="No payments yet" description="Your payment history will appear here." />
        ) : (
          <ul className="divide-y divide-client-line">
            {payments.map((payment) => (
              <li key={payment.id} className="py-3">
                <p className="text-sm font-medium text-text-dark">
                  {formatCurrency(payment.amount)} · {PAYMENT_TYPE_LABELS[payment.payment_type] ?? payment.payment_type}
                </p>
                <p className="text-xs text-text-muted mt-0.5">
                  {payment.payment_method} · {formatDateTime(payment.paid_at)}
                </p>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}
