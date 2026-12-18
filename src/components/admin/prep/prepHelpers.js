import { MENU_CATEGORIES, DISPATCH_LEAD_HOURS } from '../../../lib/constants'
import { formatDate, formatTime } from '../../../lib/utils'

// No end_time column exists on bookings — same 4-hour assumption already
// used by BookingsList.jsx's conflict detector, reused here so "overlap"
// means the same thing in both places.
const EVENT_DEFAULT_DURATION_MS = 4 * 60 * 60 * 1000

export function getEventStart(booking) {
  if (!booking.event_date) return null
  return new Date(`${booking.event_date}T${booking.event_time ?? '00:00:00'}`)
}

export function getEventEnd(booking) {
  const start = getEventStart(booking)
  return start ? new Date(start.getTime() + EVENT_DEFAULT_DURATION_MS) : null
}

function pad2(n) {
  return String(n).padStart(2, '0')
}

/**
 * Kitchen-facing only — when food needs to leave the kitchen, not when the
 * event itself starts (that's getEventStart(), still used everywhere a real
 * event time matters: conflicts, the booking record, the client page, the
 * contract). Built the same way getEventStart() parses event_date+event_time
 * — a plain local Date, not a real timezone conversion, since event_date/
 * event_time are already naive Asia/Manila wall-clock values throughout
 * this app (nowInManila() in config/season.js is the one place that
 * actually converts a real instant *into* Manila time — there's no "now"
 * involved here, just arithmetic on an already-local value). Subtracting
 * hours via setHours() lets JS's own Date normalize a midnight rollover
 * (e.g. a 1:00 AM event's dispatch lands at 10:00 PM the day before)
 * instead of hand-rolling that carry.
 */
export function getDispatchDateTime(booking) {
  const start = getEventStart(booking)
  if (!start || !booking.event_time) return null
  const dispatch = new Date(start)
  dispatch.setHours(dispatch.getHours() - DISPATCH_LEAD_HOURS)
  return dispatch
}

/**
 * { date, time, rolledToPreviousDay } for display — `date`/`time` are
 * plain 'YYYY-MM-DD'/'HH:MM:SS' strings (read back with local getters,
 * never toISOString, for the same reason noted on getDispatchDateTime)
 * so callers can reuse the existing formatDate()/formatTime() helpers.
 * Falls back to the booking's own event_date with null time/dispatch when
 * there's no event_time at all, so a caller always has *some* date to show
 * instead of a blank "—" with zero context.
 */
export function getDispatchInfo(booking) {
  const dispatch = getDispatchDateTime(booking)
  if (!dispatch) {
    return { date: booking.event_date ?? null, time: null, rolledToPreviousDay: false }
  }
  const date = `${dispatch.getFullYear()}-${pad2(dispatch.getMonth() + 1)}-${pad2(dispatch.getDate())}`
  const time = `${pad2(dispatch.getHours())}:${pad2(dispatch.getMinutes())}:00`
  return { date, time, rolledToPreviousDay: date !== booking.event_date }
}

/**
 * Who's assigned to an event, from the two separate sources in the schema:
 * the single `captain_id` FK on the booking, and the general `event_assignments`
 * crew list (cooks/drivers/etc, nothing forces anyone to be in it). Returns
 * `null` for a role with nobody assigned — callers decide how to render that
 * ("Wala pang naka-assign" on screen, a blank line on the printed sheet).
 */
export function getTeamParts(booking) {
  const assignments = booking.event_assignments ?? []
  const chefNames = assignments
    .filter((a) => a.staff?.role === 'cook')
    .map((a) => a.staff?.name)
    .filter(Boolean)
  const driverNames = assignments
    .filter((a) => a.staff?.role === 'driver')
    .map((a) => a.staff?.name)
    .filter(Boolean)

  return {
    captain: booking.captain?.name || null,
    chef: chefNames.length > 0 ? chefNames.join(', ') : null,
    driver: driverNames.length > 0 ? driverNames.join(', ') : null,
  }
}

// Every staff id tied to an event, captain included — used to detect the
// same person assigned to two overlapping events regardless of which of the
// two separate assignment mechanisms they came from.
function getAllStaffForEvent(booking) {
  const map = new Map()
  for (const a of booking.event_assignments ?? []) {
    if (a.staff_id) map.set(a.staff_id, a.staff?.name)
  }
  if (booking.captain_id) map.set(booking.captain_id, booking.captain?.name)
  return map
}

/**
 * Flags same-day event pairs that overlap in time AND share an assigned
 * person (captain_id or event_assignments) — a pure time overlap with no
 * shared staff is not a conflict worth a banner for (two events on
 * different crews can run at the same time with no problem), matching the
 * same bar the Table tab's own findConflicts() in BookingsList.jsx already
 * uses. Extended here to also catch captain_id collisions, which that
 * version doesn't check (only event_assignments).
 */
export function findDayConflicts(events) {
  const conflicts = []
  for (let i = 0; i < events.length; i++) {
    for (let j = i + 1; j < events.length; j++) {
      const a = events[i]
      const b = events[j]
      const overlaps = getEventStart(a) < getEventEnd(b) && getEventStart(b) < getEventEnd(a)
      if (!overlaps) continue

      const aStaff = getAllStaffForEvent(a)
      const bStaff = getAllStaffForEvent(b)
      const sharedNames = [...aStaff.keys()]
        .filter((id) => bStaff.has(id))
        .map((id) => aStaff.get(id))
        .filter(Boolean)

      if (sharedNames.length > 0) {
        conflicts.push({ a, b, sharedNames })
      }
    }
  }
  return conflicts
}

/**
 * "Cook for X guests" per dish, for one day's combined menu — there is no
 * per-dish quantity/serving column anywhere in the schema, so the only
 * honest aggregation is summing the guest count (`pax`) of every event that
 * has this dish confirmed. Grouped and ordered by MENU_CATEGORIES, same as
 * every other menu display in the app.
 */
export function getCombinedMenu(events) {
  const byDish = new Map()

  for (const booking of events) {
    const confirmed = (booking.booking_menu_items ?? []).filter((item) => item.status === 'confirmed')
    for (const item of confirmed) {
      if (!byDish.has(item.dish_name)) {
        byDish.set(item.dish_name, { dishName: item.dish_name, category: item.category, totalPax: 0, eventNames: [] })
      }
      const entry = byDish.get(item.dish_name)
      entry.totalPax += Number(booking.pax) || 0
      entry.eventNames.push(booking.clients?.name ?? 'Unknown client')
    }
  }

  return MENU_CATEGORIES.map((category) => ({
    category,
    dishes: [...byDish.values()].filter((d) => d.category === category),
  })).filter((group) => group.dishes.length > 0)
}

// Scales the printed menu's font/tick-box size so the dish list always fits
// the vertical room actually available on one Kitchen Sheet page (measured
// empirically against KitchenSheetDocument.jsx's fixed header/blocks/fields/
// team footer) — a continuous formula rather than fixed tiers, so it
// degrades smoothly instead of jumping at a cutoff and breaking again just
// past it. Caps at 30px (the "~30px and up" ask) for 7 dishes or fewer,
// which is as large as the page has room for anyway, and floors at 11px so
// an unreasonably long menu shrinks rather than overflows.
//
// AVAILABLE_PX is NOT the real measured budget — it's deliberately well
// under it (measured ~374px once the Food Dispatch block grew to make room
// for its own larger text; re-measure and re-tune this constant any time
// KitchenSheetDocument.jsx's header/blocks/fields chrome changes size,
// rather than assuming the old value still has headroom).
export function getMenuFontScale(dishCount) {
  const n = Math.max(dishCount, 1)
  const AVAILABLE_PX = 300
  const raw = AVAILABLE_PX / (1.9 * n - 0.4)
  const fontSize = Math.max(11, Math.min(30, Math.round(raw)))
  return {
    fontSize,
    boxSize: Math.round(fontSize * 0.87),
    rowGap: Math.round(fontSize * 0.4),
  }
}

function teamLine(team) {
  return `Captain: ${team.captain ?? 'Not yet assigned'} · Chef: ${team.chef ?? 'Not yet assigned'} · Driver: ${team.driver ?? 'Not yet assigned'}`
}

/** Plain-text summary for the "Copy summary" button. */
export function buildCopySummaryText({ dateStr, events, combinedMenu, conflicts }) {
  const lines = []
  lines.push(`PREP SHEET — ${formatDate(dateStr)}`)

  const totalPax = events.reduce((sum, b) => sum + (Number(b.pax) || 0), 0)
  const firstTime = events.reduce((earliest, b) => {
    if (!b.event_time) return earliest
    return !earliest || b.event_time < earliest ? b.event_time : earliest
  }, null)
  lines.push(
    `Events: ${events.length} · Total Guests: ${totalPax}${firstTime ? ` · First Event: ${formatTime(firstTime)}` : ''}`
  )

  lines.push('', 'COMBINED MENU')
  if (combinedMenu.every((group) => group.dishes.length === 0)) {
    lines.push('(No confirmed dishes yet.)')
  } else {
    for (const group of combinedMenu) {
      for (const dish of group.dishes) {
        lines.push(`- ${dish.dishName} — cook for ~${dish.totalPax} guests (${dish.eventNames.join(', ')})`)
      }
    }
  }

  lines.push('', 'EVENTS')
  events.forEach((booking, i) => {
    const dispatch = getDispatchInfo(booking)
    const dispatchLabel = dispatch.time ? `Dispatch ${formatTime(dispatch.time)}` : 'Dispatch —'
    const eventLabel = booking.event_time ? `Event ${formatTime(booking.event_time)}` : 'Event —'
    lines.push(
      `${i + 1}. ${booking.clients?.name ?? 'Unknown client'} — ${dispatchLabel} · ${eventLabel} · ${booking.venue || '—'} · ${booking.pax ?? '—'} pax`
    )
    lines.push(`   ${teamLine(getTeamParts(booking))}`)
  })

  if (conflicts.length > 0) {
    lines.push('', 'WARNINGS')
    for (const c of conflicts) {
      lines.push(
        `- ${c.a.clients?.name ?? 'An event'} and ${c.b.clients?.name ?? 'another event'} overlap in time (${c.sharedNames.join(', ')} assigned to both)`
      )
    }
  }

  return lines.join('\n')
}
