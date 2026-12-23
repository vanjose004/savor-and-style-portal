import { useEffect, useState } from 'react'
import { Printer, FileSignature } from 'lucide-react'
import { supabase } from '../../../lib/supabase'
import { useToast } from '../../../hooks/useToast'
import Card from '../../ui/Card'
import Button from '../../ui/Button'
import Badge from '../../ui/Badge'
import StatusBadge from '../../ui/StatusBadge'
import { formatDateTime } from '../../../lib/utils'
import { CHANGE_REQUEST_TYPE_LABELS } from '../../../lib/constants'
import BookingDocument from '../../documents/BookingDocument'
import PrintPortal from '../../documents/PrintPortal'

export default function ContractSection({ booking, onChange }) {
  const { showToast } = useToast()
  const [saving, setSaving] = useState(false)
  const [preparing, setPreparing] = useState(false)
  const [printData, setPrintData] = useState(null)
  const [recentChanges, setRecentChanges] = useState([])

  const loadRecentChanges = async () => {
    const { data } = await supabase
      .from('change_requests')
      .select('id, request_type, status, resolved_at')
      .eq('booking_id', booking.id)
      .neq('status', 'pending')
      .order('resolved_at', { ascending: false })
      .limit(3)
    setRecentChanges(data ?? [])
  }

  useEffect(() => {
    loadRecentChanges()

    const channel = supabase
      .channel(`contract-change-requests-${booking.id}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'change_requests', filter: `booking_id=eq.${booking.id}` },
        () => loadRecentChanges()
      )
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [booking.id])

  const handlePrint = async () => {
    setPreparing(true)
    const [menuRes, paymentsRes, catalogRes] = await Promise.all([
      supabase.from('booking_menu_items').select('*').eq('booking_id', booking.id),
      supabase.from('payments').select('amount, payment_method').eq('booking_id', booking.id),
      supabase.from('menu_master').select('dish_name, category, is_available'),
    ])
    setPreparing(false)

    if (menuRes.error) {
      showToast(menuRes.error.message, 'error')
      return
    }
    if (paymentsRes.error) {
      showToast(paymentsRes.error.message, 'error')
      return
    }
    if (catalogRes.error) {
      showToast(catalogRes.error.message, 'error')
      return
    }

    setPrintData({ menuItems: menuRes.data ?? [], payments: paymentsRes.data ?? [], menuCatalog: catalogRes.data ?? [] })
  }

  const handleMarkSigned = async () => {
    setSaving(true)
    const { error } = await supabase
      .from('bookings')
      .update({ contract_signed: true, contract_signed_at: new Date().toISOString() })
      .eq('id', booking.id)
    setSaving(false)

    if (error) {
      showToast(error.message, 'error')
      return
    }

    showToast('Contract marked as signed.')
    onChange()
  }

  return (
    <Card
      title="Contract"
      actions={
        <Button variant="secondary" size="sm" onClick={handlePrint} disabled={preparing}>
          <Printer className="w-4 h-4" />
          {preparing ? 'Preparing…' : 'Print / Download PDF'}
        </Button>
      }
    >
      <div className="flex items-center justify-between gap-4">
        {booking.contract_signed ? (
          <Badge color="success">
            Signed{booking.contract_signed_at ? ` — ${formatDateTime(booking.contract_signed_at)}` : ''}
          </Badge>
        ) : (
          <Badge color="warning">Not Signed</Badge>
        )}
        {!booking.contract_signed && (
          <Button size="sm" onClick={handleMarkSigned} disabled={saving}>
            <FileSignature className="w-4 h-4" />
            {saving ? 'Saving…' : 'Mark as Signed'}
          </Button>
        )}
      </div>

      {recentChanges.length > 0 && (
        <div className="mt-4 pt-4 border-t border-gold/10 space-y-2">
          <p className="text-xs font-medium text-text-muted uppercase tracking-wide">Recent Change Requests</p>
          <ul className="space-y-1.5">
            {recentChanges.map((request) => (
              <li key={request.id} className="flex items-center justify-between gap-3 text-sm">
                <span className="text-text-dark truncate">
                  {CHANGE_REQUEST_TYPE_LABELS[request.request_type] ?? request.request_type}
                </span>
                <span className="flex items-center gap-2 shrink-0">
                  <StatusBadge status={request.status} />
                  {request.resolved_at && (
                    <span className="text-xs text-text-muted">{formatDateTime(request.resolved_at)}</span>
                  )}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {printData && (
        <PrintPortal onDone={() => setPrintData(null)}>
          <BookingDocument
            booking={booking}
            menuItems={printData.menuItems}
            payments={printData.payments}
            menuCatalog={printData.menuCatalog}
          />
        </PrintPortal>
      )}
    </Card>
  )
}
