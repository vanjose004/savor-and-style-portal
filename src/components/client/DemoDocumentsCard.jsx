import { useState } from 'react'
import { FileSignature, Receipt, Download, Eye, Printer } from 'lucide-react'
import { formatCurrency, formatDateTime } from '../../lib/utils'
import { PAYMENT_TYPE_LABELS } from '../../lib/constants'
import { generateAcknowledgementReceiptPDF } from '../../lib/pdf'
import BookingDocument from '../documents/BookingDocument'
import PrintPortal from '../documents/PrintPortal'
import { DEMO_BOOKING, DEMO_MENU_ITEMS_DETAILED, DEMO_PAYMENT } from '../../lib/demoBooking'

export default function DemoDocumentsCard() {
  const [generatingId, setGeneratingId] = useState(null)
  const [showPrint, setShowPrint] = useState(false)

  const handleGenerate = async (id, generate) => {
    setGeneratingId(id)
    await generate()
    setGeneratingId(null)
  }

  return (
    <div className="rounded-xl bg-client-card border border-client-line p-4 sm:p-5">
      <h2 className="font-heading text-lg font-bold text-text-dark mb-2">Documents</h2>
      <ul className="divide-y divide-client-line">
        <li className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 py-3">
          <div className="flex items-center gap-2 text-sm font-medium text-text-dark">
            <FileSignature className="w-4 h-4 text-client-maroon shrink-0" />
            Booking Form &amp; Contract (Sample)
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

        <li className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 py-3">
          <div className="flex items-center gap-2 min-w-0">
            <Receipt className="w-4 h-4 text-client-maroon shrink-0" />
            <div className="min-w-0">
              <p className="text-sm font-medium text-text-dark truncate">
                Acknowledgement Receipt ({DEMO_PAYMENT.ar_number})
              </p>
              <p className="text-xs text-text-muted">
                {formatCurrency(DEMO_PAYMENT.amount)} · {PAYMENT_TYPE_LABELS[DEMO_PAYMENT.payment_type]} ·{' '}
                {formatDateTime(DEMO_PAYMENT.paid_at)}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={generatingId === DEMO_PAYMENT.id}
              onClick={() =>
                handleGenerate(DEMO_PAYMENT.id, () =>
                  generateAcknowledgementReceiptPDF(DEMO_BOOKING, DEMO_PAYMENT, { watermark: true, mode: 'view' })
                )
              }
              className="inline-flex items-center justify-center gap-1.5 min-h-11 px-4 rounded-lg border border-client-maroon text-client-maroon text-sm font-medium hover:bg-client-maroon/5 transition-colors disabled:opacity-60"
            >
              <Eye className="w-4 h-4" />
              View
            </button>
            <button
              type="button"
              disabled={generatingId === DEMO_PAYMENT.id}
              onClick={() =>
                handleGenerate(DEMO_PAYMENT.id, () =>
                  generateAcknowledgementReceiptPDF(DEMO_BOOKING, DEMO_PAYMENT, { watermark: true })
                )
              }
              className="inline-flex items-center justify-center gap-1.5 min-h-11 px-4 rounded-lg bg-client-maroon text-white text-sm font-medium hover:bg-client-maroon-deep transition-colors disabled:opacity-60"
            >
              <Download className="w-4 h-4" />
              {generatingId === DEMO_PAYMENT.id ? 'Preparing…' : 'Download'}
            </button>
          </div>
        </li>
      </ul>

      {showPrint && (
        <PrintPortal onDone={() => setShowPrint(false)}>
          <BookingDocument
            booking={DEMO_BOOKING}
            menuItems={DEMO_MENU_ITEMS_DETAILED}
            payments={[DEMO_PAYMENT]}
            watermark
          />
        </PrintPortal>
      )}
    </div>
  )
}
