import { useEffect, useState } from 'react'
import { Printer, Plus, Trash2, CheckCircle2 } from 'lucide-react'
import { supabase } from '../../../lib/supabase'
import { useToast } from '../../../hooks/useToast'
import Card from '../../ui/Card'
import Button from '../../ui/Button'
import Input from '../../ui/Input'
import Field from '../../ui/Field'
import Modal from '../../ui/Modal'
import Spinner from '../../ui/Spinner'
import Badge from '../../ui/Badge'
import { formatDate } from '../../../lib/utils'
import { OPS_CHECKLIST_GROUPS, OPS_CHECKLIST_GROUP_LABELS } from '../../../lib/constants'
import OpsChecklistDocument from '../../documents/OpsChecklistDocument'
import PrintPortal from '../../documents/PrintPortal'

const TIME_FIELDS = [
  ['call_time', 'Call time'],
  ['loading_time', 'Loading'],
  ['food_out_time', 'Alis ng food'],
  ['team_out_time', 'Alis ng team'],
  ['arrival_time', 'Dating sa venue'],
  ['all_set_time', 'ALL SET'],
  ['event_start_time', 'Event start'],
  ['event_end_time', 'Event end'],
  ['pack_up_time', 'Pack up'],
]

function subtractOneHour(time) {
  if (!time) return null
  const [h, m] = time.split(':').map(Number)
  const total = (h * 60 + m - 60 + 24 * 60) % (24 * 60)
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`
}

function addHours(time, hours) {
  if (!time || !hours) return null
  const [h, m] = time.split(':').map(Number)
  const total = (h * 60 + m + hours * 60) % (24 * 60)
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`
}

export default function OpsChecklistSection({ booking }) {
  const { showToast } = useToast()
  const [loading, setLoading] = useState(true)
  const [checklist, setChecklist] = useState(null)
  const [entries, setEntries] = useState([])
  const [captainName, setCaptainName] = useState(null)
  const [menuItems, setMenuItems] = useState([])
  const [form, setForm] = useState(null)
  const [saving, setSaving] = useState(false)
  const [newDagdagLabel, setNewDagdagLabel] = useState('')
  const [addingDagdag, setAddingDagdag] = useState(false)
  const [preparing, setPreparing] = useState(false)
  const [printing, setPrinting] = useState(false)
  const [closeModalOpen, setCloseModalOpen] = useState(false)
  const [closing, setClosing] = useState(false)

  const load = async () => {
    setLoading(true)

    const [checklistRes, captainRes, menuRes] = await Promise.all([
      supabase.from('ops_checklists').select('*').eq('booking_id', booking.id).maybeSingle(),
      booking.captain_id
        ? supabase.from('staff').select('name').eq('id', booking.captain_id).maybeSingle()
        : Promise.resolve({ data: null, error: null }),
      supabase.from('booking_menu_items').select('dish_name').eq('booking_id', booking.id).eq('status', 'confirmed'),
    ])

    if (captainRes.error) showToast(captainRes.error.message, 'error')
    setCaptainName(captainRes.data?.name ?? null)

    if (menuRes.error) showToast(menuRes.error.message, 'error')
    setMenuItems(menuRes.data ?? [])

    if (checklistRes.error) {
      showToast(checklistRes.error.message, 'error')
      setLoading(false)
      return
    }

    let checklistRow = checklistRes.data

    if (!checklistRow) {
      const eventStart = booking.event_time ? booking.event_time.slice(0, 5) : null
      const eventEnd = addHours(eventStart, booking.service_hours)

      const { data: created, error: createError } = await supabase
        .from('ops_checklists')
        .insert({
          booking_id: booking.id,
          event_start_time: eventStart,
          event_end_time: eventEnd,
          all_set_time: subtractOneHour(eventStart),
          color: booking.event_motif || null,
        })
        .select()
        .single()

      if (createError) {
        showToast(createError.message, 'error')
        setLoading(false)
        return
      }
      checklistRow = created

      const { data: templateItems, error: templateError } = await supabase
        .from('ops_checklist_template_items')
        .select('*')
        .order('group_key')
        .order('sort_order')

      if (templateError) {
        showToast(templateError.message, 'error')
      } else {
        const toSeed = (templateItems ?? [])
          .map((item) => ({
            booking_id: booking.id,
            group_key: item.group_key,
            label: item.label,
            is_highlighted: item.is_highlighted,
            is_color_coded: item.is_color_coded,
            sort_order: item.sort_order,
          }))

        if (toSeed.length > 0) {
          const { error: seedError } = await supabase.from('ops_checklist_entries').insert(toSeed)
          if (seedError) showToast(seedError.message, 'error')
        }
      }
    }

    setChecklist(checklistRow)
    setForm({
      landmark: checklistRow.landmark ?? '',
      driver_name: checklistRow.driver_name ?? '',
      team_name: checklistRow.team_name ?? '',
      color: checklistRow.color ?? '',
      call_time: checklistRow.call_time?.slice(0, 5) ?? '',
      loading_time: checklistRow.loading_time?.slice(0, 5) ?? '',
      food_out_time: checklistRow.food_out_time?.slice(0, 5) ?? '',
      team_out_time: checklistRow.team_out_time?.slice(0, 5) ?? '',
      arrival_time: checklistRow.arrival_time?.slice(0, 5) ?? '',
      all_set_time: checklistRow.all_set_time?.slice(0, 5) ?? '',
      event_start_time: checklistRow.event_start_time?.slice(0, 5) ?? '',
      event_end_time: checklistRow.event_end_time?.slice(0, 5) ?? '',
      pack_up_time: checklistRow.pack_up_time?.slice(0, 5) ?? '',
    })

    const { data: entryRows, error: entriesError } = await supabase
      .from('ops_checklist_entries')
      .select('*')
      .eq('booking_id', booking.id)
      .order('group_key')
      .order('sort_order')

    if (entriesError) showToast(entriesError.message, 'error')
    setEntries(entryRows ?? [])

    setLoading(false)
  }

  useEffect(() => {
    load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [booking.id])

  const dirty =
    checklist &&
    form &&
    Object.keys(form).some((key) => form[key] !== (checklist[key]?.slice ? checklist[key].slice(0, 5) : checklist[key] ?? ''))

  const handleSave = async () => {
    setSaving(true)
    const payload = Object.fromEntries(Object.entries(form).map(([key, value]) => [key, value || null]))
    const { data, error } = await supabase
      .from('ops_checklists')
      .update(payload)
      .eq('id', checklist.id)
      .select()
      .single()
    setSaving(false)

    if (error) {
      showToast(error.message, 'error')
      return
    }

    setChecklist(data)
    showToast('Ops checklist saved.')
  }

  const handleToggle = async (entry, field) => {
    const nextValue = !entry[field]
    const atField = field === 'alis' ? 'alis_at' : 'balik_at'
    const nextAt = nextValue ? new Date().toISOString() : null

    setEntries((prev) =>
      prev.map((e) => (e.id === entry.id ? { ...e, [field]: nextValue, [atField]: nextAt } : e))
    )

    const { error } = await supabase
      .from('ops_checklist_entries')
      .update({ [field]: nextValue, [atField]: nextAt })
      .eq('id', entry.id)

    if (error) {
      showToast(error.message, 'error')
      load()
    }
  }

  const handleAddDagdag = async () => {
    const label = newDagdagLabel.trim()
    if (!label) return

    setAddingDagdag(true)
    const dagdagCount = entries.filter((e) => e.group_key === 'dagdag').length
    const { data, error } = await supabase
      .from('ops_checklist_entries')
      .insert({ booking_id: booking.id, group_key: 'dagdag', label, sort_order: dagdagCount + 1 })
      .select()
      .single()
    setAddingDagdag(false)

    if (error) {
      showToast(error.message, 'error')
      return
    }

    setEntries((prev) => [...prev, data])
    setNewDagdagLabel('')
  }

  const handleDeleteEntry = async (entry) => {
    const { error } = await supabase.from('ops_checklist_entries').delete().eq('id', entry.id)
    if (error) {
      showToast(error.message, 'error')
      return
    }
    setEntries((prev) => prev.filter((e) => e.id !== entry.id))
  }

  const entriesByGroup = Object.fromEntries(
    [...OPS_CHECKLIST_GROUPS, 'dagdag'].map((key) => [key, entries.filter((e) => e.group_key === key)])
  )

  const openItems = entries.filter((e) => e.alis && !e.balik)

  const handleConfirmClose = async () => {
    setClosing(true)
    const { data, error } = await supabase
      .from('ops_checklists')
      .update({ closed_at: new Date().toISOString() })
      .eq('id', checklist.id)
      .select()
      .single()
    setClosing(false)

    if (error) {
      showToast(error.message, 'error')
      return
    }

    setChecklist(data)
    setCloseModalOpen(false)
    showToast('Event closed out.')
  }

  const handlePrint = async () => {
    setPreparing(true)
    await load()
    setPreparing(false)
    setPrinting(true)
  }

  if (loading || !form) {
    return (
      <Card title="Ops Checklist">
        <div className="flex justify-center py-6">
          <Spinner className="w-6 h-6" />
        </div>
      </Card>
    )
  }

  return (
    <div className="space-y-6">
      <Card
        title="Ops Checklist"
        actions={
          <div className="flex items-center gap-2">
            {checklist?.closed_at && <Badge color="success">Closed {formatDate(checklist.closed_at)}</Badge>}
            <Button variant="secondary" size="sm" onClick={handlePrint} disabled={preparing}>
              <Printer className="w-4 h-4" />
              {preparing ? 'Preparing…' : 'Print'}
            </Button>
            <Button size="sm" onClick={() => setCloseModalOpen(true)}>
              <CheckCircle2 className="w-4 h-4" />
              Close out
            </Button>
          </div>
        }
      >
        <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3 text-sm">
          <Field label="Client" value={booking.clients?.name || '—'} />
          <Field label="Contact no." value={booking.clients?.phone || '—'} />
          <Field label="Event type" value={booking.event_type} />
          <Field label="Date" value={formatDate(booking.event_date)} />
          <Field label="Venue / Address" value={booking.venue || '—'} />
          <Field label="No. of pax" value={booking.pax ?? '—'} />
          <Field label="Package" value={booking.package_tier || '—'} />
          <Field label="Motif / Theme" value={booking.event_motif || '—'} />
          <Field label="Menu" value={menuItems.length > 0 ? menuItems.map((m) => m.dish_name).join(', ') : '—'} />
          <Field label="Client Requests" value={booking.special_requests || '—'} />
          <Field label="Team Captain" value={captainName || 'Unassigned'} />
        </dl>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-4 pt-4 border-t border-gold/10">
          <Input label="Landmark" value={form.landmark} onChange={(e) => setForm({ ...form, landmark: e.target.value })} />
          <Input
            label="Driver"
            value={form.driver_name}
            onChange={(e) => setForm({ ...form, driver_name: e.target.value })}
          />
          <Input label="Team" value={form.team_name} onChange={(e) => setForm({ ...form, team_name: e.target.value })} />
          <Input
            label="Kulay (Color)"
            value={form.color}
            onChange={(e) => setForm({ ...form, color: e.target.value })}
          />
        </div>

        <p className="text-xs font-semibold uppercase tracking-wide text-text-muted mt-4 pt-4 border-t border-gold/10">
          Time
        </p>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 mt-2">
          {TIME_FIELDS.map(([key, label]) => (
            <Input
              key={key}
              type="time"
              label={label}
              value={form[key]}
              onChange={(e) => setForm({ ...form, [key]: e.target.value })}
            />
          ))}
        </div>

        <div className="mt-4 flex justify-end">
          <Button size="sm" onClick={handleSave} disabled={!dirty || saving}>
            {saving ? 'Saving…' : 'Save'}
          </Button>
        </div>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="space-y-4">
          <ItemGroupCard title={OPS_CHECKLIST_GROUP_LABELS.dining} entries={entriesByGroup.dining} onToggle={handleToggle} />
          <ItemGroupCard
            title={OPS_CHECKLIST_GROUP_LABELS.buffet_food}
            entries={entriesByGroup.buffet_food}
            onToggle={handleToggle}
          />
          <Card title="Dagdag">
            <ItemRows entries={entriesByGroup.dagdag} onToggle={handleToggle} onDelete={handleDeleteEntry} removable />
            <div className="flex gap-2 mt-3 pt-3 border-t border-gold/10">
              <Input
                placeholder="Add item for this event…"
                value={newDagdagLabel}
                onChange={(e) => setNewDagdagLabel(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleAddDagdag()}
              />
              <Button size="sm" onClick={handleAddDagdag} disabled={addingDagdag || !newDagdagLabel.trim()}>
                <Plus className="w-4 h-4" />
              </Button>
            </div>
          </Card>
        </div>
        <div className="space-y-4">
          <ItemGroupCard
            title={OPS_CHECKLIST_GROUP_LABELS.tables_chairs}
            entries={entriesByGroup.tables_chairs}
            onToggle={handleToggle}
          />
          <ItemGroupCard
            title={OPS_CHECKLIST_GROUP_LABELS.styling}
            entries={entriesByGroup.styling}
            onToggle={handleToggle}
          />
          <p className="text-xs italic text-text-muted -mt-2">*Color coded. Kulay: {form.color || '—'}</p>
        </div>
        <div className="space-y-4">
          <ItemGroupCard
            title={OPS_CHECKLIST_GROUP_LABELS.team}
            entries={entriesByGroup.team}
            onToggle={handleToggle}
          />
          <ItemGroupCard
            title={OPS_CHECKLIST_GROUP_LABELS.tools}
            entries={entriesByGroup.tools}
            onToggle={handleToggle}
          />
          <ItemGroupCard
            title={OPS_CHECKLIST_GROUP_LABELS.linis_uwi}
            entries={entriesByGroup.linis_uwi}
            onToggle={handleToggle}
          />
        </div>
      </div>

      <Modal
        open={closeModalOpen}
        onClose={() => setCloseModalOpen(false)}
        title="Close Out Event"
        footer={
          <>
            <Button variant="secondary" onClick={() => setCloseModalOpen(false)} disabled={closing}>
              Cancel
            </Button>
            <Button onClick={handleConfirmClose} disabled={closing}>
              {closing ? 'Closing…' : 'Close Out'}
            </Button>
          </>
        }
      >
        {openItems.length === 0 ? (
          <p className="text-sm text-text-dark">Everything that was taken out (Alis) has been marked returned (Balik).</p>
        ) : (
          <>
            <p className="text-sm text-text-dark mb-3">
              These items were taken out (Alis) but aren't marked returned (Balik) yet:
            </p>
            <ul className="text-sm text-danger space-y-1 mb-3">
              {openItems.map((item) => (
                <li key={item.id}>• {item.label}</li>
              ))}
            </ul>
            <p className="text-sm text-text-muted">You can still close out — double-check with the team captain first.</p>
          </>
        )}
      </Modal>

      {printing && (
        <PrintPortal onDone={() => setPrinting(false)}>
          <OpsChecklistDocument
            booking={booking}
            checklist={checklist}
            menuItems={menuItems}
            captainName={captainName}
            entriesByGroup={entriesByGroup}
          />
        </PrintPortal>
      )}
    </div>
  )
}

function ItemGroupCard({ title, entries, onToggle }) {
  return (
    <Card title={title}>
      <ItemRows entries={entries} onToggle={onToggle} />
    </Card>
  )
}

function ItemRows({ entries, onToggle, onDelete, removable = false }) {
  if (!entries || entries.length === 0) {
    return <p className="text-sm text-text-muted">No items.</p>
  }

  return (
    <div className="space-y-1">
      <div className="flex justify-end gap-6 text-xs font-semibold text-text-muted uppercase tracking-wide pr-1">
        <span>Alis</span>
        <span>Balik</span>
      </div>
      <ul className="divide-y divide-gold/10">
        {entries.map((entry) => (
          <li key={entry.id} className="flex items-center justify-between gap-2 py-1.5">
            <span className={`text-sm text-text-dark min-w-0 truncate ${entry.is_highlighted ? 'font-bold' : ''}`}>
              {entry.label}
              {entry.is_color_coded ? '*' : ''}
            </span>
            <span className="flex items-center gap-4 shrink-0">
              <input
                type="checkbox"
                className="rounded border-gold/40 text-wine focus:ring-2 focus:ring-wine/30"
                checked={entry.alis}
                onChange={() => onToggle(entry, 'alis')}
                aria-label={`${entry.label} Alis`}
              />
              <input
                type="checkbox"
                className="rounded border-gold/40 text-wine focus:ring-2 focus:ring-wine/30"
                checked={entry.balik}
                onChange={() => onToggle(entry, 'balik')}
                aria-label={`${entry.label} Balik`}
              />
              {removable && (
                <button
                  type="button"
                  onClick={() => onDelete(entry)}
                  className="text-text-muted hover:text-danger transition-colors"
                  aria-label={`Delete ${entry.label}`}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}
