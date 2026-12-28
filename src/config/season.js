// Flip this to force the Christmas theme on or off regardless of the date —
// the one place to toggle it. 'auto' follows the Dec 1 – Jan 6 window below.
const SEASON_OVERRIDE = 'auto' // 'on' | 'off' | 'auto'

// The stored event_date/event_time values are already naive Philippine-local
// values (nothing elsewhere in the app converts them), so the only place a
// real timezone conversion matters is computing "what is today, in Manila" —
// this avoids the season (and "is this event upcoming") flipping a day early
// or late just because the browser or server clock is in a different zone.
export function nowInManila() {
  return new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Manila' }))
}

function isWithinSeasonWindow(date) {
  const month = date.getMonth() // 0-indexed
  const day = date.getDate()
  if (month === 11) return true // December
  if (month === 0 && day <= 6) return true // Jan 1–6
  return false
}

export function isSeasonActive() {
  if (SEASON_OVERRIDE === 'on') return true
  if (SEASON_OVERRIDE === 'off') return false
  return isWithinSeasonWindow(nowInManila())
}

export const SEASON_GREETINGS = {
  adminBanner: 'Maligayang Pasko, Estrella Catering team! Busy season ahead, so check the Team tab for conflicts.',
  clientFooter: 'Maligayang Pasko at Manigong Bagong Taon!',
  clientPill: 'Maligayang Pasko',
}
