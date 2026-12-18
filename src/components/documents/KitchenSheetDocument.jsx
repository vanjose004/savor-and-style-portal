import { formatTime } from '../../lib/utils'
import { getMenuFontScale, getDispatchInfo } from '../admin/prep/prepHelpers'

// Internal kitchen-facing document — plain black-on-white, no branding, no
// client-facing polish. Deliberately separate from the chef portal's own
// src/pages/chef/KitchenOrderSheet.jsx (different audience/route, A4, no
// tick boxes) and from the client contract's BookingDocument.jsx (different
// audience). @page{size:letter} to match BookingDocument.jsx's convention —
// the chef portal's sheet is the one outlier still using A4.
const KITCHEN_STYLES = `
@page{size:letter;margin:0}
.sns-kitchen{background:#fff}
.sns-kitchen .pg{width:816px;height:1056px;box-sizing:border-box;background:#fff;color:#000;font-family:Arial,Helvetica,sans-serif;position:relative;display:flex;flex-direction:column;overflow:hidden;page-break-after:always;padding:48px 56px}
.sns-kitchen .hdr{text-align:center;border-bottom:4px solid #000;padding-bottom:14px;margin-bottom:18px;flex:none}
.sns-kitchen .title{font-size:38px;font-weight:800;letter-spacing:.06em;text-transform:uppercase;margin:0}
.sns-kitchen .subtitle{font-size:17px;margin-top:4px;color:#333}
.sns-kitchen .blocks{display:flex;gap:14px;margin-bottom:16px;flex:none}
.sns-kitchen .block{flex:1;border:3px solid #000;border-radius:8px;padding:10px 12px;text-align:center}
.sns-kitchen .block-label{font-size:12px;font-weight:700;letter-spacing:.1em;text-transform:uppercase;color:#555}
.sns-kitchen .block-value{font-size:32px;font-weight:800;line-height:1.1;margin-top:2px}
.sns-kitchen .block-sub{font-size:15px;font-weight:600;color:#333;margin-top:2px}
.sns-kitchen .block-pax{background:#f5f5f5}
.sns-kitchen .block-pax .block-value{font-size:52px;line-height:1.05}
.sns-kitchen .block-pax .block-sub{font-size:14px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:#555}
.sns-kitchen .block-dispatch{background:#000;border-color:#000}
.sns-kitchen .block-dispatch .block-label{color:#ccc}
.sns-kitchen .block-dispatch .block-value{font-size:58px;line-height:1;color:#fff}
.sns-kitchen .block-dispatch .block-sub{font-size:13px;font-weight:700;color:#ddd;margin-top:6px}
.sns-kitchen .fields{display:flex;flex-direction:column;gap:12px;margin-bottom:14px;flex:none}
.sns-kitchen .field{border:1.5px solid #000;border-radius:6px;padding:9px 14px}
.sns-kitchen .field-label{font-size:12px;font-weight:700;text-transform:uppercase;color:#555}
.sns-kitchen .field-value{font-size:19px;font-weight:600;margin-top:2px;white-space:pre-wrap}
.sns-kitchen .field-special{border-width:1.5px}
.sns-kitchen .field-special.has-content{border-width:4px;border-color:#000;background:#f7f7f7}
.sns-kitchen .field-value-special{font-size:23px;font-weight:800;margin-top:3px;white-space:pre-wrap;line-height:1.25}
.sns-kitchen .menu{flex:1 1 auto;min-height:0;display:flex;flex-direction:column}
.sns-kitchen .menu-title{font-size:15px;font-weight:700;text-transform:uppercase;border-bottom:2px solid #000;padding-bottom:6px;margin-bottom:10px;flex:none}
.sns-kitchen .menu-list{display:flex;flex-direction:column}
.sns-kitchen .dish-row{display:flex;align-items:center}
.sns-kitchen .tick{border:3px solid #000;border-radius:4px;flex:none}
.sns-kitchen .dish-name{font-weight:700}
.sns-kitchen .team{border-top:3px solid #000;padding-top:12px;margin-top:14px;display:grid;grid-template-columns:repeat(3,1fr);gap:16px;flex:none}
.sns-kitchen .team-label{font-size:12px;font-weight:700;text-transform:uppercase;color:#555}
.sns-kitchen .team-line{font-size:18px;font-weight:600;border-bottom:1.5px solid #000;min-height:26px;padding-top:4px}
@media print{
  html,body{background:#fff !important}
  .sns-kitchen *{print-color-adjust:exact;-webkit-print-color-adjust:exact}
}
`

function formatDateBlock(dateStr) {
  if (!dateStr) return { top: '—', sub: '' }
  const date = new Date(`${dateStr}T00:00:00`)
  return {
    top: date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }).toUpperCase(),
    sub: date.toLocaleDateString('en-US', { weekday: 'long' }).toUpperCase(),
  }
}

function TeamLine({ label, name }) {
  return (
    <div>
      <p className="team-label">{label}</p>
      <p className="team-line">{name || ' '}</p>
    </div>
  )
}

function KitchenPage({ booking, menuItems, team }) {
  const dispatch = getDispatchInfo(booking)
  const dateBlock = formatDateBlock(dispatch.date)
  const scale = getMenuFontScale(menuItems.length)
  const clientName = booking.clients?.name ?? booking.client_name ?? 'Unknown client'
  const subtitle = [clientName, booking.event_type].filter(Boolean).join(' — ')
  const hasSpecialRequests = Boolean(booking.special_requests?.trim())
  const eventStartsLabel = booking.event_time ? `Event starts ${formatTime(booking.event_time)}` : 'Event starts —'

  return (
    <div className="pg">
      <div className="hdr">
        <h1 className="title">Kitchen Sheet</h1>
        <p className="subtitle">{subtitle}</p>
      </div>

      <div className="blocks">
        <div className="block">
          <p className="block-label">Date</p>
          <p className="block-value">{dateBlock.top}</p>
          <p className="block-sub">{dateBlock.sub}</p>
        </div>
        <div className="block block-dispatch">
          <p className="block-label">Food Dispatch</p>
          <p className="block-value">{dispatch.time ? formatTime(dispatch.time) : '—'}</p>
          <p className="block-sub">{eventStartsLabel}</p>
        </div>
        <div className="block block-pax">
          <p className="block-label">Pax</p>
          <p className="block-value">{booking.pax ?? '—'}</p>
          <p className="block-sub">guests</p>
        </div>
      </div>

      <div className="fields">
        <div className="field">
          <p className="field-label">Venue</p>
          <p className="field-value">{booking.venue || '—'}</p>
        </div>
        <div className={`field field-special${hasSpecialRequests ? ' has-content' : ''}`}>
          <p className="field-label">Special Requests</p>
          <p className="field-value-special">{booking.special_requests || 'None'}</p>
        </div>
      </div>

      <div className="menu">
        <p className="menu-title">Menu ({menuItems.length})</p>
        <div className="menu-list" style={{ gap: scale.rowGap }}>
          {menuItems.length === 0 ? (
            <p style={{ fontSize: 16, fontStyle: 'italic', color: '#555' }}>No confirmed menu items.</p>
          ) : (
            menuItems.map((item) => (
              <div className="dish-row" key={item.dish_name} style={{ gap: scale.rowGap }}>
                <span className="tick" style={{ width: scale.boxSize, height: scale.boxSize }} />
                <span className="dish-name" style={{ fontSize: scale.fontSize }}>
                  {item.dish_name}
                </span>
              </div>
            ))
          )}
        </div>
      </div>

      <div className="team">
        <TeamLine label="Chef" name={team.chef} />
        <TeamLine label="Captain" name={team.captain} />
        <TeamLine label="Driver" name={team.driver} />
      </div>
    </div>
  )
}

/**
 * One letter-sized page per event. `events` is always an array — a single
 * "Print kitchen sheet" click passes a 1-length array, "Print all events"
 * passes every event for the day — so there's one rendering path for both.
 * Each entry: { booking, menuItems (confirmed booking_menu_items rows),
 * team: { captain, chef, driver } (strings or null) }.
 */
export default function KitchenSheetDocument({ events }) {
  return (
    <div className="sns-kitchen">
      <style>{KITCHEN_STYLES}</style>
      {events.map(({ booking, menuItems, team }) => (
        <KitchenPage key={booking.id} booking={booking} menuItems={menuItems} team={team} />
      ))}
    </div>
  )
}
