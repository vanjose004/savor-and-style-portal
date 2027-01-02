import { useEffect, useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import { ArrowLeft, ListChecks, Search, UserCheck } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { useToast } from '../../hooks/useToast'
import { useStaffProfile } from '../../hooks/useStaffProfile'
import Card from '../../components/ui/Card'
import Spinner from '../../components/ui/Spinner'
import StatusBadge from '../../components/ui/StatusBadge'
import EmptyState from '../../components/ui/EmptyState'
import Field from '../../components/ui/Field'
import Input from '../../components/ui/Input'
import { formatDate, formatTime } from '../../lib/utils'
import {
  MENU_CATEGORIES,
  CHECKLIST_CATEGORIES,
  CHECKLIST_CATEGORY_LABELS,
  STAFF_ROLE_LABELS,
  OPS_CHECKLIST_GROUPS,
  OPS_CHECKLIST_GROUP_LABELS,
} from '../../lib/constants'

export default function StaffEventDetail() {
  const { id } = useParams()
  const { showToast } = useToast()
  const { profile } = useStaffProfile()
  const [event, setEvent] = useState(null)
  const [menuItems, setMenuItems] = useState([])
  const [checklist, setChecklist] = useState([])
  const [opsChecklist, setOpsChecklist] = useState(null)
  const [opsEntries, setOpsEntries] = useState([])
  const [guests, setGuests] = useState([])
  const [guestQuery, setGuestQuery] = useState('')
  const [loading, setLoading] = useState(true)

  const load = async () => {
    setLoading(true)
    const [eventRes, menuRes, checklistRes, opsChecklistRes, opsEntriesRes, guestsRes] = await Promise.all([
      supabase.from('staff_event_bookings').select('*').eq('id', id).single(),
      supabase.from('booking_menu_items').select('*').eq('booking_id', id).eq('status', 'confirmed').order('category'),
      supabase.from('checklists').select('*').eq('booking_id', id).order('category'),
      supabase.from('ops_checklists').select('*').eq('booking_id', id).maybeSingle(),
      supabase.from('ops_checklist_entries').select('*').eq('booking_id', id).order('group_key').order('sort_order'),
      supabase.from('portal_guests').select('id, full_name, rsvp_status, checked_in_at').eq('booking_id', id).order('full_name'),
    ])

    if (eventRes.error) {
      showToast(eventRes.error.message, 'error')
    } else {
      setEvent(eventRes.data)
    }
    if (!menuRes.error) setMenuItems(menuRes.data ?? [])
    if (!checklistRes.error) setChecklist(checklistRes.data ?? [])
    if (!opsChecklistRes.error) setOpsChecklist(opsChecklistRes.data ?? null)
    if (!opsEntriesRes.error) setOpsEntries(opsEntriesRes.data ?? [])
    if (!guestsRes.error) setGuests(guestsRes.data ?? [])
    setLoading(false)
  }

  const handleCheckIn = async (guest) => {
    const checkedIn = !guest.checked_in_at
    setGuests((prev) => prev.map((g) => (g.id === guest.id ? { ...g, checked_in_at: checkedIn ? new Date().toISOString() : null } : g)))
    const { error } = await supabase
      .from('portal_guests')
      .update({ checked_in_at: checkedIn ? new Date().toISOString() : null })
      .eq('id', guest.id)
    if (error) {
      showToast(error.message, 'error')
      load()
    }
  }

  useEffect(() => {
    load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id])

  const handleToggle = async (item) => {
    const isDone = !item.is_done
    const doneAt = isDone ? new Date().toISOString() : null
    setChecklist((prev) => prev.map((i) => (i.id === item.id ? { ...i, is_done: isDone, done_at: doneAt } : i)))

    const { error } = await supabase.from('checklists').update({ is_done: isDone, done_at: doneAt }).eq('id', item.id)
    if (error) {
      showToast(error.message, 'error')
      load()
    }
  }

  const handleToggleOps = async (entry, field) => {
    const nextValue = !entry[field]
    const atField = field === 'alis' ? 'alis_at' : 'balik_at'
    const nextAt = nextValue ? new Date().toISOString() : null

    setOpsEntries((prev) =>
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

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24">
        <Spinner className="w-8 h-8" />
      </div>
    )
  }

  if (!event) {
    return <p className="text-sm text-text-muted">Event not found.</p>
  }

  const groupedMenu = MENU_CATEGORIES.map((category) => ({
    category,
    dishes: menuItems.filter((item) => item.category === category),
  })).filter((group) => group.dishes.length > 0)

  const groupedChecklist = CHECKLIST_CATEGORIES.map((category) => ({
    category,
    items: checklist.filter((item) => item.category === category),
  })).filter((group) => group.items.length > 0)

  const groupedOpsEntries = [...OPS_CHECKLIST_GROUPS, 'dagdag']
    .map((group) => ({
      group,
      label: group === 'dagdag' ? 'Dagdag' : OPS_CHECKLIST_GROUP_LABELS[group],
      entries: opsEntries.filter((e) => e.group_key === group),
    }))
    .filter((g) => g.entries.length > 0)

  const role = event.role_for_event || (profile?.role ? STAFF_ROLE_LABELS[profile.role] : null)

  return (
    <div className="space-y-4">
      <Link to="/staff/dashboard" className="inline-flex items-center gap-1 text-sm text-wine hover:underline">
        <ArrowLeft className="w-4 h-4" />
        Back to my events
      </Link>

      <div className="flex items-center justify-between gap-3 flex-wrap">
        <h1 className="font-heading text-2xl font-bold text-wine">{event.event_type}</h1>
        <StatusBadge status={event.status} />
      </div>

      <Card title="Event Details">
        <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3 text-sm">
          <Field label="Date" value={formatDate(event.event_date)} />
          <Field label="Time" value={event.event_time ? formatTime(event.event_time) : '—'} />
          <Field label="Venue" value={event.venue || '—'} />
          <Field label="Guests" value={event.pax ?? '—'} />
          <Field label="Service Hours" value={event.service_hours} />
          <Field label="Your Role" value={role || '—'} />
        </dl>
        {event.lechon_chopping && <p className="text-sm text-text-muted mt-3">Includes lechon chopping.</p>}
        {event.special_requests && (
          <div className="mt-4 pt-4 border-t border-gold/10">
            <p className="text-text-muted text-sm mb-1">Special Requests</p>
            <p className="text-sm text-text-dark whitespace-pre-wrap">{event.special_requests}</p>
          </div>
        )}
      </Card>

      <Card title="Menu">
        {!event.menu_confirmed ? (
          <p className="text-sm text-text-muted">Menu pending confirmation.</p>
        ) : groupedMenu.length === 0 ? (
          <p className="text-sm text-text-muted">No confirmed dishes yet.</p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {groupedMenu.map(({ category, dishes }) => (
              <div key={category}>
                <p className="text-sm font-semibold text-wine mb-1">{category}</p>
                <ul className="text-sm text-text-dark space-y-0.5">
                  {dishes.map((dish) => (
                    <li key={dish.id}>{dish.dish_name}</li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        )}
      </Card>

      <Card title="Checklist">
        {checklist.length === 0 ? (
          <EmptyState icon={ListChecks} title="No checklist items" description="Tasks for this event will appear here." />
        ) : (
          <div className="space-y-4">
            {groupedChecklist.map(({ category, items }) => (
              <div key={category}>
                <p className="text-xs font-semibold uppercase tracking-wide text-text-muted mb-1">
                  {CHECKLIST_CATEGORY_LABELS[category]}
                </p>
                <ul className="space-y-1">
                  {items.map((item) => (
                    <li key={item.id}>
                      <label className="flex items-center gap-2 text-sm text-text-dark">
                        <input
                          type="checkbox"
                          className="rounded border-gold/40 text-wine focus:ring-2 focus:ring-wine/30"
                          checked={item.is_done}
                          onChange={() => handleToggle(item)}
                        />
                        <span className={item.is_done ? 'line-through text-text-muted' : ''}>{item.item}</span>
                      </label>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        )}
      </Card>

      {opsChecklist && (
        <Card title="Ops Checklist">
          <dl className="grid grid-cols-2 sm:grid-cols-3 gap-x-4 gap-y-2 text-sm mb-4 pb-4 border-b border-gold/10">
            <Field label="Call time" value={opsChecklist.call_time ? formatTime(opsChecklist.call_time) : '—'} />
            <Field label="Loading" value={opsChecklist.loading_time ? formatTime(opsChecklist.loading_time) : '—'} />
            <Field label="Alis ng food" value={opsChecklist.food_out_time ? formatTime(opsChecklist.food_out_time) : '—'} />
            <Field label="Alis ng team" value={opsChecklist.team_out_time ? formatTime(opsChecklist.team_out_time) : '—'} />
            <Field label="Dating sa venue" value={opsChecklist.arrival_time ? formatTime(opsChecklist.arrival_time) : '—'} />
            <Field label="ALL SET" value={opsChecklist.all_set_time ? formatTime(opsChecklist.all_set_time) : '—'} />
            <Field label="Pack up" value={opsChecklist.pack_up_time ? formatTime(opsChecklist.pack_up_time) : '—'} />
            <Field label="Landmark" value={opsChecklist.landmark || '—'} />
            <Field label="Kulay (Color)" value={opsChecklist.color || '—'} />
          </dl>

          {groupedOpsEntries.length === 0 ? (
            <EmptyState icon={ListChecks} title="No ops checklist items" description="Items will appear here once the office sets up this event's checklist." />
          ) : (
            <div className="space-y-4">
              {groupedOpsEntries.map(({ group, label, entries }) => (
                <div key={group}>
                  <div className="flex justify-between items-center mb-1">
                    <p className="text-xs font-semibold uppercase tracking-wide text-text-muted">{label}</p>
                    <div className="flex gap-6 text-xs font-semibold text-text-muted uppercase tracking-wide pr-1">
                      <span>Alis</span>
                      <span>Balik</span>
                    </div>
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
                            onChange={() => handleToggleOps(entry, 'alis')}
                            aria-label={`${entry.label} Alis`}
                          />
                          <input
                            type="checkbox"
                            className="rounded border-gold/40 text-wine focus:ring-2 focus:ring-wine/30"
                            checked={entry.balik}
                            onChange={() => handleToggleOps(entry, 'balik')}
                            aria-label={`${entry.label} Balik`}
                          />
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          )}
        </Card>
      )}

      {event.event_type === 'Wedding' && guests.length > 0 && (
        <Card title="Guest Check-In">
          <div className="relative mb-3">
            <Search className="w-4 h-4 text-text-muted absolute left-3 top-1/2 -translate-y-1/2" />
            <Input className="pl-9" placeholder="Search guest name…" value={guestQuery} onChange={(e) => setGuestQuery(e.target.value)} />
          </div>
          <ul className="divide-y divide-gold/10 max-h-96 overflow-y-auto">
            {guests
              .filter((g) => g.full_name.toLowerCase().includes(guestQuery.toLowerCase()))
              .map((guest) => (
                <li key={guest.id} className="py-2.5 flex items-center justify-between gap-3">
                  <span className="text-sm text-text-dark truncate">{guest.full_name}</span>
                  <button
                    onClick={() => handleCheckIn(guest)}
                    className={`shrink-0 flex items-center gap-1.5 text-xs font-medium px-2.5 py-1.5 rounded-full border ${
                      guest.checked_in_at ? 'bg-success/10 text-success border-success/30' : 'border-gold/30 text-text-muted'
                    }`}
                  >
                    <UserCheck className="w-3.5 h-3.5" />
                    {guest.checked_in_at ? 'Checked In' : 'Check In'}
                  </button>
                </li>
              ))}
          </ul>
        </Card>
      )}
    </div>
  )
}
