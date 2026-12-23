import { useEffect, useState } from 'react'
import { FileSignature, Receipt, Download, Printer } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import Card from '../ui/Card'
import Button from '../ui/Button'
import { formatCurrency, formatDateTime } from '../../lib/utils'
import { PAYMENT_TYPE_LABELS } from '../../lib/constants'
import { generateAcknowledgementReceiptPDF } from '../../lib/pdf'
import BookingDocument from '../documents/BookingDocument'
import PrintPortal from '../documents/PrintPortal'
import { DEMO_BOOKING, DEMO_MENU_ITEMS_DETAILED, DEMO_PAYMENT } from '../../lib/demoBooking'

export default function DemoDocumentsCard() {
  const [generatingId, setGeneratingId] = useState(null)
  const [showPrint, setShowPrint] = useState(false)
  // menu_master is publicly readable (same catalog the real admin/client menu
  // pickers use) — fetched live here too, so the sample document's Menu List
  // always matches the real one instead of carrying its own hardcoded copy.
  const [menuCatalog, setMenuCatalog] = useState([])

  useEffect(() => {
    let cancelled = false
    supabase
      .from('menu_master')
      .select('dish_name, category, is_available')
      .then(({ data, error }) => {
        if (!cancelled && !error) setMenuCatalog(data ?? [])
      })
    return () => {
      cancelled = true
    }
  }, [])

  const handleGenerate = async (id, generate) => {
    setGeneratingId(id)
    await generate()
    setGeneratingId(null)
  }

  return (
    <Card title="Documents">
      <ul className="divide-y divide-gold/10">
        <li className="flex items-center justify-between gap-3 py-3">
          <div className="flex items-center gap-2 text-sm font-medium text-text-dark">
            <FileSignature className="w-4 h-4 text-wine shrink-0" />
            Booking Form &amp; Contract (Sample)
          </div>
          <Button variant="secondary" size="sm" onClick={() => setShowPrint(true)}>
            <Printer className="w-4 h-4" />
            Print / Download PDF
          </Button>
        </li>

        <li className="flex items-center justify-between gap-3 py-3">
          <div className="flex items-center gap-2 min-w-0">
            <Receipt className="w-4 h-4 text-wine shrink-0" />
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
          <Button
            variant="secondary"
            size="sm"
            disabled={generatingId === DEMO_PAYMENT.id}
            onClick={() =>
              handleGenerate(DEMO_PAYMENT.id, () =>
                generateAcknowledgementReceiptPDF(DEMO_BOOKING, DEMO_PAYMENT, { watermark: true })
              )
            }
          >
            <Download className="w-4 h-4" />
            {generatingId === DEMO_PAYMENT.id ? 'Preparing…' : 'Download'}
          </Button>
        </li>
      </ul>

      {showPrint && (
        <PrintPortal onDone={() => setShowPrint(false)}>
          <BookingDocument
            booking={DEMO_BOOKING}
            menuItems={DEMO_MENU_ITEMS_DETAILED}
            payments={[DEMO_PAYMENT]}
            menuCatalog={menuCatalog}
            watermark
          />
        </PrintPortal>
      )}
    </Card>
  )
}
