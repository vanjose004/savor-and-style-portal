import { useEffect, useState } from 'react'
import { FileSignature, Receipt, Download, Eye, Printer } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import Spinner from '../ui/Spinner'
import { formatCurrency, formatDateTime } from '../../lib/utils'
import { PAYMENT_TYPE_LABELS } from '../../lib/constants'
import { generateAcknowledgementReceiptPDF } from '../../lib/pdf'
import BookingDocument from '../documents/BookingDocument'
import PrintPortal from '../documents/PrintPortal'

export default function DocumentsCard({ accessToken, booking }) {
  const [menuItems, setMenuItems] = useState([])
  const [payments, setPayments] = useState([])
  const [loading, setLoading] = useState(true)
  const [generatingId, setGeneratingId] = useState(null)
  const [showPrint, setShowPrint] = useState(false)

  useEffect(() => {
    let cancelled = false

    async function load() {
      setLoading(true)
      const [menuResult, paymentsResult] = await Promise.all([
        supabase.rpc('get_booking_menu_items_by_token', { p_access_token: accessToken }),
        supabase.rpc('get_booking_payments_by_token', { p_access_token: accessToken }),
      ])
      if (cancelled) return
      if (!menuResult.error) setMenuItems(menuResult.data ?? [])
      if (!paymentsResult.error) setPayments(paymentsResult.data ?? [])
      setLoading(false)
    }

    load()

    return () => {
      cancelled = true
    }
  }, [accessToken])

  const handleGenerate = async (id, generate) => {
    setGeneratingId(id)
    await generate()
    setGeneratingId(null)
  }

  if (loading) {
    return (
      <div className="rounded-xl bg-client-card border border-client-line p-4 sm:p-5">
        <div className="flex justify-center py-6">
          <Spinner className="w-6 h-6" />
        </div>
      </div>
    )
  }

  return (
    <div className="rounded-xl bg-client-card border border-client-line p-4 sm:p-5">
      <h2 className="font-heading text-lg font-bold text-text-dark mb-2">Documents</h2>
      <ul className="divide-y divide-client-line">
        <li className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 py-3">
          <div className="flex items-center gap-2 text-sm font-medium text-text-dark">
            <FileSignature className="w-4 h-4 text-client-maroon shrink-0" />
            Booking Form &amp; Contract
          </div>
          <button
            type="button"
            onClick={() => setShowPrint(true)}
            className="inline-flex items-center justify-center gap-1.5 min-h-11 px-4 rounded-lg bg-client-maroon text-white text-sm font-medium hover:bg-client-maroon-deep transition-colors shrink-0"
          >
            <Printer className="w-4 h-4" />
            Print / Download PDF
          </button>
        </li>

        {payments.map((payment) => (
          <li key={payment.id} className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 py-3">
            <div className="flex items-center gap-2 min-w-0">
              <Receipt className="w-4 h-4 text-client-maroon shrink-0" />
              <div className="min-w-0">
                <p className="text-sm font-medium text-text-dark truncate">
                  Acknowledgement Receipt{payment.ar_number ? ` (${payment.ar_number})` : ''}
                </p>
                <p className="text-xs text-text-muted">
                  {formatCurrency(payment.amount)} · {PAYMENT_TYPE_LABELS[payment.payment_type] ?? payment.payment_type} ·{' '}
                  {formatDateTime(payment.paid_at)}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={generatingId === payment.id}
                onClick={() =>
                  handleGenerate(payment.id, () => generateAcknowledgementReceiptPDF(booking, payment, { mode: 'view' }))
                }
                className="inline-flex items-center justify-center gap-1.5 min-h-11 px-4 rounded-lg border border-client-maroon text-client-maroon text-sm font-medium hover:bg-client-maroon/5 transition-colors disabled:opacity-60"
              >
                <Eye className="w-4 h-4" />
                View
              </button>
              <button
                type="button"
                disabled={generatingId === payment.id}
                onClick={() => handleGenerate(payment.id, () => generateAcknowledgementReceiptPDF(booking, payment))}
                className="inline-flex items-center justify-center gap-1.5 min-h-11 px-4 rounded-lg bg-client-maroon text-white text-sm font-medium hover:bg-client-maroon-deep transition-colors disabled:opacity-60"
              >
                <Download className="w-4 h-4" />
                {generatingId === payment.id ? 'Preparing…' : 'Download'}
              </button>
            </div>
          </li>
        ))}
      </ul>

      {showPrint && (
        <PrintPortal onDone={() => setShowPrint(false)}>
          <BookingDocument booking={booking} menuItems={menuItems} payments={payments} />
        </PrintPortal>
      )}
    </div>
  )
}
