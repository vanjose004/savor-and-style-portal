import { useEffect, useState } from 'react'
import { supabase } from '../../../lib/supabase'
import { useToast } from '../../../hooks/useToast'
import { PACKAGE_TIERS } from '../../../lib/constants'
import Card from '../../ui/Card'
import Button from '../../ui/Button'
import Select from '../../ui/Select'

// A separate field from booking.menu_package ("Package 1".."Package 4", the
// admin quoting label) — confirmed unrelated naming schemes, so this is its
// own dropdown rather than a derived/guessed mapping. Only used to tick the
// Package box on the Booking Form & Contract document (Page 1); no
// selection means no tick, left blank for hand-writing.
export default function PackageTierCard({ booking, onChange, onDirtyChange }) {
  const { showToast } = useToast()
  const [tier, setTier] = useState(booking.package_tier ?? '')
  const [saving, setSaving] = useState(false)

  // Legacy bookings may still carry 'Custom' (pre-rebrand option, no longer
  // offered) — keep it selectable here so its dropdown doesn't silently
  // blank out when opened.
  const options =
    booking.package_tier && !PACKAGE_TIERS.includes(booking.package_tier)
      ? [...PACKAGE_TIERS, booking.package_tier]
      : PACKAGE_TIERS

  useEffect(() => {
    setTier(booking.package_tier ?? '')
  }, [booking.package_tier])

  const dirty = tier !== (booking.package_tier ?? '')

  useEffect(() => {
    onDirtyChange?.(dirty)
  }, [dirty, onDirtyChange])

  const handleSave = async () => {
    setSaving(true)
    const { error } = await supabase.from('bookings').update({ package_tier: tier || null }).eq('id', booking.id)
    setSaving(false)

    if (error) {
      showToast(error.message, 'error')
      return
    }

    showToast('Package tier saved.')
    onChange()
  }

  return (
    <Card title="Package Tier">
      <p className="text-xs text-text-muted mb-2">
        Ticks the Package box on the Booking Form & Contract document. Leave unset to print a blank line.
      </p>
      <Select
        placeholder="Not set"
        options={options}
        value={tier}
        onChange={(e) => setTier(e.target.value)}
      />
      <div className="mt-3 flex justify-end">
        <Button size="sm" onClick={handleSave} disabled={!dirty || saving}>
          {saving ? 'Saving…' : 'Save'}
        </Button>
      </div>
    </Card>
  )
}
