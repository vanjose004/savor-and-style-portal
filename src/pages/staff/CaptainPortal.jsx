import { useEffect, useMemo, useState } from 'react'
import { Navigate } from 'react-router-dom'
import { Users, MapPin, Gift, Truck, RefreshCw, Clock } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { useStaffProfile } from '../../hooks/useStaffProfile'
import { nowInManila } from '../../config/season'
import { formatDate, formatTime } from '../../lib/utils'
import { MENU_CATEGORIES, DEFAULT_INCLUSIONS, LECHON_NOTE } from '../../lib/constants'
import { getDispatchInfo } from '../../components/admin/prep/prepHelpers'
import Card from '../../components/ui/Card'
import Spinner from '../../components/ui/Spinner'
import EmptyState from '../../components/ui/EmptyState'
import ForceChangePassword from '../../components/staff/ForceChangePassword'

const STORAGE_KEY = 'captain-portal-identity'

function hasCatering(booking) {
  return (booking.services ?? ['catering']).includes('catering')
}

function manilaDateStr(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

function loadStoredIdentity() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    return raw ? JSON.parse(raw) : null
  } catch {
    return null
  }
}

function IdentityPicker({ captains, onPick }) {
  return (
    <div className="min-h-screen bg-cream flex items-center justify-center px-4 py-10">
      <div className="w-full max-w-md space-y-4">
        <h1 className="font-heading text-3xl font-bold text-wine text-center">Sino ka?</h1>
        <p className="text-base text-text-muted text-center">
          Piliin ang pangalan mo para malaman kung alin ang "Events ko".
        </p>
        {captains.length === 0 ? (
          <EmptyState
            icon={Users}
            title="Walang captain na naka-list"
            description="Hingin sa admin na idagdag ka sa Team Accounts bilang Captain."
          />
        ) : (
          <div className="space-y-2.5">
            {captains.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => onPick(c)}
                className="w-full min-h-16 px-5 rounded-xl bg-warm-white border-2 border-gold/30 text-xl font-semibold text-text-dark hover:border-wine hover:bg-cream transition-colors"
              >
                {c.name}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

function EventCard({ event, menuItems }) {
  const dispatch = getDispatchInfo(event)
  const catering = hasCatering(event)
  const confirmedByCategory = MENU_CATEGORIES.map((category) => ({
    category,
    dishes: menuItems.filter((item) => item.category === category),
  })).filter((group) => group.dishes.length > 0)

  return (
    <Card className="flex flex-col gap-3">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-lg font-bold text-text-dark">{event.event_type}</p>
          {event.event_motif && <p className="text-sm text-text-muted">{event.event_motif}</p>}
        </div>
        <div className="flex items-center gap-1.5 text-text-muted shrink-0">
          <Users className="w-5 h-5" />
          <span className="text-lg font-bold text-text-dark">{event.pax ?? '—'}</span>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div className="rounded-lg bg-black text-white px-3 py-2 text-center">
          <p className="text-[11px] font-bold uppercase tracking-wide text-gray-300">Food Dispatch</p>
          <p className="text-2xl font-extrabold">{dispatch.time ? formatTime(dispatch.time) : '—'}</p>
        </div>
        <div className="rounded-lg bg-cream border border-gold/30 px-3 py-2 text-center">
          <p className="text-[11px] font-bold uppercase tracking-wide text-text-muted">Event Starts</p>
          <p className="text-2xl font-extrabold text-text-dark">
            {event.event_time ? formatTime(event.event_time) : '—'}
          </p>
        </div>
      </div>

      {event.venue && (
        <div className="flex items-start gap-2 text-base text-text-dark">
          <MapPin className="w-5 h-5 text-text-muted shrink-0 mt-0.5" />
          <span>{event.venue}</span>
        </div>
      )}

      {catering && (
        <div>
          <p className="text-sm font-bold text-text-muted uppercase tracking-wide mb-1">Menu</p>
          {confirmedByCategory.length === 0 ? (
            <p className="text-base text-text-muted italic">Walang menu pa</p>
          ) : (
            <div className="space-y-1.5">
              {confirmedByCategory.map((group) => (
                <div key={group.category}>
                  <p className="text-sm font-semibold text-wine">{group.category}</p>
                  <ul className="text-base text-text-dark">
                    {group.dishes.map((dish) => (
                      <li key={dish.dish_name} className="flex gap-1.5">
                        <span aria-hidden="true">•</span>
                        <span>{dish.dish_name}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {catering && (
        <div>
          <p className="text-sm font-bold text-text-muted uppercase tracking-wide mb-1">Inclusions</p>
          <ul className="text-base text-text-dark space-y-0.5">
            {DEFAULT_INCLUSIONS.map((item) => (
              <li key={item} className="flex gap-1.5">
                <span aria-hidden="true">•</span>
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {event.freebies?.length > 0 && (
        <div className="flex items-start gap-2 text-base text-text-dark">
          <Gift className="w-5 h-5 text-text-muted shrink-0 mt-0.5" />
          <p>{event.freebies.map((f) => (f.quantity ? `${f.name} (${f.quantity})` : f.name)).join(', ')}</p>
        </div>
      )}

      {event.lechon_chopping && (
        <div className="flex items-start gap-2 text-base text-text-dark">
          <Truck className="w-5 h-5 text-text-muted shrink-0 mt-0.5" />
          <p>{LECHON_NOTE}</p>
        </div>
      )}

      {event.special_requests && (
        <div className="border-t border-gold/10 pt-2">
          <p className="text-sm font-bold text-text-muted uppercase tracking-wide mb-1">Special Requests</p>
          <p className="text-base text-text-dark whitespace-pre-wrap">{event.special_requests}</p>
        </div>
      )}

      <div className="border-t border-gold/10 pt-2">
        <p className="text-sm text-text-muted">
          Captain: <span className="font-semibold text-text-dark">{event.captain_name || 'Wala pang naka-assign'}</span>
        </p>
      </div>

      <div className="border-t border-gold/10 pt-2">
        <p className="text-sm font-semibold text-text-muted uppercase tracking-wide">Checklist</p>
        <p className="text-sm text-text-muted italic">Coming soon</p>
      </div>
    </Card>
  )
}

function EventGroup({ title, groupedByDate, menuByBooking }) {
  if (groupedByDate.length === 0) {
    return <EmptyState icon={Clock} title={`Walang ${title.toLowerCase()}`} description="Walang event dito ngayon." />
  }

  return (
    <div className="space-y-4">
      {groupedByDate.map(([date, events]) => (
        <div key={date} className="space-y-2.5">
          <h3 className="text-base font-bold text-wine uppercase tracking-wide">{formatDate(date)}</h3>
          <div className="space-y-3">
            {events.map((event) => (
              <EventCard key={event.id} event={event} menuItems={menuByBooking[event.id] ?? []} />
            ))}
          </div>
        </div>
      ))}
    </div>
  )
}

export default function CaptainPortal() {
  const { profile, loading: profileLoading } = useStaffProfile()
  const [passwordJustChanged, setPasswordJustChanged] = useState(false)
  const [identity, setIdentity] = useState(() => loadStoredIdentity())
  const [captains, setCaptains] = useState([])
  const [events, setEvents] = useState([])
  const [menuByBooking, setMenuByBooking] = useState({})
  const [loadingData, setLoadingData] = useState(true)

  const todayStr = useMemo(() => manilaDateStr(nowInManila()), [])

  useEffect(() => {
    let cancelled = false

    async function load() {
      setLoadingData(true)
      const [captainsRes, eventsRes] = await Promise.all([
        supabase.from('staff').select('id, name').eq('role', 'captain').eq('is_active', true).order('name'),
        supabase
          .from('captain_event_view')
          .select('*')
          .gte('event_date', todayStr)
          .order('event_date', { ascending: true }),
      ])

      if (cancelled) return

      const eventList = eventsRes.data ?? []
      setCaptains(captainsRes.data ?? [])
      setEvents(eventList)

      if (eventList.length > 0) {
        const { data: menuData } = await supabase
          .from('booking_menu_items')
          .select('booking_id, dish_name, category, status')
          .in(
            'booking_id',
            eventList.map((e) => e.id)
          )
          .eq('status', 'confirmed')

        if (cancelled) return

        const grouped = {}
        for (const item of menuData ?? []) {
          ;(grouped[item.booking_id] ??= []).push(item)
        }
        setMenuByBooking(grouped)
      }

      setLoadingData(false)
    }

    load()

    return () => {
      cancelled = true
    }
  }, [todayStr])

  const handlePickIdentity = (captain) => {
    setIdentity(captain)
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(captain))
    } catch {
      // localStorage unavailable (private browsing, etc.) — identity just
      // won't persist across reloads; not worth surfacing an error for.
    }
  }

  const handleChangeIdentity = () => {
    setIdentity(null)
    try {
      localStorage.removeItem(STORAGE_KEY)
    } catch {
      // see note above
    }
  }

  const myEvents = useMemo(
    () => (identity ? events.filter((e) => e.captain_id === identity.id) : []),
    [events, identity]
  )
  const otherEvents = useMemo(
    () => events.filter((e) => !identity || e.captain_id !== identity.id),
    [events, identity]
  )

  const groupByDate = (list) => {
    const map = new Map()
    for (const e of list) {
      if (!map.has(e.event_date)) map.set(e.event_date, [])
      map.get(e.event_date).push(e)
    }
    return Array.from(map.entries())
  }

  if (profileLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-cream">
        <Spinner className="w-8 h-8" />
      </div>
    )
  }

  // Defense-in-depth only — the real boundary is captain_event_view's
  // is_captain() check, which a non-captain simply gets zero rows from
  // regardless of what page they land on.
  if (profile && profile.role !== 'captain') {
    return <Navigate to="/staff/dashboard" replace />
  }

  if (profile?.must_change_password && !passwordJustChanged) {
    return <ForceChangePassword onDone={() => setPasswordJustChanged(true)} />
  }

  if (!identity) {
    return <IdentityPicker captains={captains} onPick={handlePickIdentity} />
  }

  return (
    <div className="min-h-screen bg-cream">
      <header className="bg-wine text-warm-white px-4 py-4">
        <div className="max-w-2xl mx-auto flex items-center justify-between">
          <div>
            <p className="text-sm text-warm-white/70">Captain Portal</p>
            <p className="font-heading text-xl font-bold">{identity.name}</p>
          </div>
          <button
            type="button"
            onClick={handleChangeIdentity}
            className="flex items-center gap-1.5 text-sm text-warm-white/80 hover:text-warm-white transition-colors"
          >
            <RefreshCw className="w-4 h-4" />
            Palitan ang pangalan
          </button>
        </div>
      </header>

      <main className="max-w-2xl mx-auto px-4 py-6 space-y-8">
        {loadingData ? (
          <div className="flex justify-center py-16">
            <Spinner className="w-8 h-8" />
          </div>
        ) : (
          <>
            <section className="space-y-3">
              <h2 className="font-heading text-2xl font-bold text-wine">Events ko</h2>
              <EventGroup title="Events ko" groupedByDate={groupByDate(myEvents)} menuByBooking={menuByBooking} />
            </section>

            <section className="space-y-3">
              <h2 className="font-heading text-2xl font-bold text-wine">Lahat ng paparating</h2>
              <EventGroup
                title="paparating"
                groupedByDate={groupByDate(otherEvents)}
                menuByBooking={menuByBooking}
              />
            </section>
          </>
        )}
      </main>
    </div>
  )
}
