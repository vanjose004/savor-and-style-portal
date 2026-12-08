import { useEffect, useState } from 'react'
import { ClipboardList } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import Spinner from '../ui/Spinner'
import EmptyState from '../ui/EmptyState'
import { formatDateTime } from '../../lib/utils'
import { UPDATE_TYPE_LABELS } from '../../lib/constants'

const POLL_INTERVAL_MS = 15000

// Each update type gets a distinct tag color so the kind of update is
// scannable at a glance — not just the message text.
const TAG_COLORS = {
  payment_update: 'bg-client-paid-soft text-client-green',
  menu_update: 'bg-client-pill text-client-gold-deep',
  headcount_change: 'bg-client-tile text-client-maroon',
  confirmation: 'bg-client-paid-soft text-client-green',
  reminder: 'bg-client-pill text-client-gold-deep',
  contract_update: 'bg-client-tile text-client-maroon',
  general_update: 'bg-client-tile text-text-muted',
  change_request_update: 'bg-client-tile text-client-maroon',
}

export default function ClientUpdatesCard({ accessToken }) {
  const [updates, setUpdates] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancelled = false

    async function load(showSpinner) {
      if (showSpinner) setLoading(true)
      const { data, error } = await supabase.rpc('get_booking_updates_by_token', { p_access_token: accessToken })
      if (cancelled) return
      if (!error) setUpdates(data ?? [])
      if (showSpinner) setLoading(false)
    }

    load(true)
    const interval = setInterval(() => load(false), POLL_INTERVAL_MS)

    return () => {
      cancelled = true
      clearInterval(interval)
    }
  }, [accessToken])

  return (
    <div className="rounded-xl bg-client-card border border-client-line p-4 sm:p-5">
      <h2 className="font-heading text-lg font-bold text-text-dark mb-3">Updates</h2>
      {loading ? (
        <div className="flex justify-center py-6">
          <Spinner className="w-6 h-6" />
        </div>
      ) : updates.length === 0 ? (
        <EmptyState icon={ClipboardList} title="No updates yet" description="Updates from your caterer will appear here." />
      ) : (
        <ul className="space-y-4">
          {updates.map((update) => (
            <li key={update.id}>
              <div className="flex items-center gap-2 mb-1 flex-wrap">
                <span
                  className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium whitespace-nowrap ${
                    TAG_COLORS[update.update_type] ?? 'bg-client-tile text-text-muted'
                  }`}
                >
                  {UPDATE_TYPE_LABELS[update.update_type] ?? update.update_type}
                </span>
                <span className="text-xs text-text-muted">{formatDateTime(update.created_at)}</span>
              </div>
              <p className="text-sm text-text-dark whitespace-pre-wrap">{update.message}</p>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
