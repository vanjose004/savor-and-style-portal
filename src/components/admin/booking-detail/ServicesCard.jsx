import { useEffect, useState } from 'react'
import { supabase } from '../../../lib/supabase'
import { useToast } from '../../../hooks/useToast'
import Card from '../../ui/Card'
import Button from '../../ui/Button'
import { SERVICE_TYPES, SERVICE_TYPE_LABELS } from '../../../lib/constants'

const CHECKBOX_CLASS = 'rounded border-gold/40 text-wine focus:ring-2 focus:ring-wine/30'

function sameServices(a, b) {
  if (a.length !== b.length) return false
  const sortedA = [...a].sort()
  const sortedB = [...b].sort()
  return sortedA.every((value, index) => value === sortedB[index])
}

export default function ServicesCard({ booking, onChange, onDirtyChange }) {
  const { showToast } = useToast()
  const [services, setServices] = useState(booking.services ?? ['catering'])
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    setServices(booking.services ?? ['catering'])
  }, [booking.services])

  const dirty = !sameServices(services, booking.services ?? ['catering'])

  useEffect(() => {
    onDirtyChange?.(dirty)
  }, [dirty, onDirtyChange])

  const handleToggle = (type) => {
    setServices((prev) => (prev.includes(type) ? prev.filter((t) => t !== type) : [...prev, type]))
  }

  const handleSave = async () => {
    if (services.length === 0) {
      showToast('Select at least one service.', 'error')
      return
    }

    setSaving(true)
    const { error } = await supabase.from('bookings').update({ services }).eq('id', booking.id)
    setSaving(false)

    if (error) {
      showToast(error.message, 'error')
      return
    }

    showToast('Services saved.')
    onChange()
  }

  return (
    <Card title="Services">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
        {SERVICE_TYPES.map((type) => (
          <label key={type} className="flex items-center gap-2 text-sm font-medium text-text-dark min-h-11">
            <input
              type="checkbox"
              className={CHECKBOX_CLASS}
              checked={services.includes(type)}
              onChange={() => handleToggle(type)}
            />
            {SERVICE_TYPE_LABELS[type]}
          </label>
        ))}
      </div>
      <div className="mt-3 flex justify-end">
        <Button size="sm" onClick={handleSave} disabled={!dirty || saving}>
          {saving ? 'Saving…' : 'Save'}
        </Button>
      </div>
    </Card>
  )
}
