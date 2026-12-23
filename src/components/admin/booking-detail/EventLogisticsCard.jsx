import { useEffect, useState } from 'react'
import { supabase } from '../../../lib/supabase'
import { useToast } from '../../../hooks/useToast'
import Card from '../../ui/Card'
import Button from '../../ui/Button'
import Select from '../../ui/Select'
import Input from '../../ui/Input'
import { STAFF_ROLE_LABELS } from '../../../lib/constants'

export default function EventLogisticsCard({ booking, hasCatering = true, onChange, onDirtyChange }) {
  const { showToast } = useToast()
  const [staffOptions, setStaffOptions] = useState([])
  const [captainId, setCaptainId] = useState(booking.captain_id ?? '')
  const [buffetTime, setBuffetTime] = useState(booking.buffet_time?.slice(0, 5) ?? '')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    setCaptainId(booking.captain_id ?? '')
    setBuffetTime(booking.buffet_time?.slice(0, 5) ?? '')
  }, [booking.captain_id, booking.buffet_time])

  useEffect(() => {
    supabase
      .from('staff')
      .select('id, name, role')
      .eq('is_active', true)
      .eq('role', 'captain')
      .order('name')
      .then(({ data, error }) => {
        if (error) {
          showToast(error.message, 'error')
          return
        }
        setStaffOptions(data ?? [])
      })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const handleSave = async () => {
    setSaving(true)
    const { error } = await supabase
      .from('bookings')
      .update({ captain_id: captainId || null, buffet_time: buffetTime || null })
      .eq('id', booking.id)
    setSaving(false)

    if (error) {
      showToast(error.message, 'error')
      return
    }

    showToast('Event logistics saved.')
    onChange()
  }

  const dirty = captainId !== (booking.captain_id ?? '') || buffetTime !== (booking.buffet_time?.slice(0, 5) ?? '')

  useEffect(() => {
    onDirtyChange?.(dirty)
  }, [dirty, onDirtyChange])

  return (
    <Card title="Event Logistics">
      <div className="space-y-3">
        <Select
          label="Captain"
          placeholder="Unassigned"
          options={staffOptions.map((s) => ({ value: s.id, label: `${s.name} (${STAFF_ROLE_LABELS[s.role] ?? s.role})` }))}
          value={captainId}
          onChange={(e) => setCaptainId(e.target.value)}
        />
        {hasCatering && (
          <Input
            type="time"
            label="Buffet Ready Time"
            value={buffetTime}
            onChange={(e) => setBuffetTime(e.target.value)}
          />
        )}
      </div>
      <div className="mt-3 flex justify-end">
        <Button size="sm" onClick={handleSave} disabled={!dirty || saving}>
          {saving ? 'Saving…' : 'Save'}
        </Button>
      </div>
    </Card>
  )
}
