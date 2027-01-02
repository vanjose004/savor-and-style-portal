import { formatDate, formatTime } from '../../lib/utils'
import { BUSINESS, OPS_CHECKLIST_GROUP_LABELS } from '../../lib/constants'

// Internal ops-facing document — single A4 page, white background, no
// cream/pink fills, matching "Estrella Event Checklist.pdf". Self-contained
// scoped styles, same independence as KitchenSheetDocument.jsx and
// BookingDocument.jsx — none of the three share a stylesheet.
const OPS_STYLES = `
@page{size:A4 portrait;margin:0}
.sns-ops{background:#fff}
.sns-ops .pg{width:210mm;height:297mm;box-sizing:border-box;background:#fff;color:#111;font-family:Arial,Helvetica,sans-serif;padding:8mm;display:flex;flex-direction:column;overflow:hidden;page-break-after:always}
.sns-ops .hdr{text-align:center;flex:none}
.sns-ops .hdr h1{margin:0;font-size:14pt;font-weight:700;letter-spacing:.02em;color:#5a0a12;text-transform:uppercase}
.sns-ops .hdr h2{margin:0.5mm 0 0;font-size:10pt;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:#111}
.sns-ops .box{border:0.35mm solid #5a0a12;margin-top:1.2mm;flex:none}
.sns-ops .box-title{background:#5a0a12;color:#fff;font-size:8.5pt;font-weight:700;letter-spacing:.03em;text-transform:uppercase;padding:0.6mm 2mm;display:flex;justify-content:space-between}
.sns-ops .box-body{padding:1mm 2.2mm}
.sns-ops .details-grid{display:grid;grid-template-columns:1fr 1fr;column-gap:4mm}
.sns-ops .dl{display:flex;font-size:8.5pt;padding:0.5mm 0;border-bottom:0.2mm dotted #ccc}
.sns-ops .dl b{font-weight:700;margin-right:1.2mm;white-space:nowrap}
.sns-ops .dl span{flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.sns-ops .time-grid{display:grid;grid-template-columns:repeat(3,1fr);column-gap:4mm}
.sns-ops .notes-grid{display:grid;grid-template-columns:1fr 1fr;column-gap:4mm;margin-top:1.2mm}
.sns-ops .notes-text{font-size:8.5pt;white-space:pre-wrap;min-height:16mm;line-height:1.35}
.sns-ops .items-row{display:flex;gap:2.5mm;margin-top:1.2mm;flex:1 1 auto;min-height:0;overflow:hidden}
.sns-ops .items-col{flex:1;display:flex;flex-direction:column;gap:1mm;min-width:0;overflow:hidden}
.sns-ops .grp-cols{display:flex;gap:3mm;font-size:7pt;font-weight:700;text-transform:none;letter-spacing:0}
.sns-ops .grp-cols span{width:8mm;text-align:center;white-space:nowrap}
.sns-ops .item-row{display:flex;align-items:center;justify-content:space-between;height:4.6mm;box-sizing:border-box;font-size:8.5pt;padding:0 2mm;border-bottom:0.2mm solid #eee;gap:1.5mm}
.sns-ops .item-row.hl .item-label{font-weight:700;font-size:9pt;color:#5a0a12}
.sns-ops .item-label{flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.sns-ops .item-label.blank{border-bottom:0.2mm solid #999;margin-bottom:0.8mm}
.sns-ops .chks{display:flex;gap:2.2mm;flex:none}
.sns-ops .bx{width:4mm;height:4mm;display:inline-flex;align-items:center;justify-content:center}
.sns-ops .bx i{width:3.6mm;height:3.6mm;border:0.3mm solid #000;display:inline-flex;align-items:center;justify-content:center;box-sizing:border-box}
.sns-ops .chk{font-size:8pt;font-weight:900;line-height:1;color:#5a0a12}
.sns-ops .ft{flex:none;margin-top:2mm;padding-top:1.5mm;border-top:0.35mm solid #5a0a12;font-size:8.5pt;display:grid;grid-template-columns:1fr 1fr;row-gap:4mm;column-gap:6mm}
.sns-ops .ft-item{display:flex;align-items:flex-end;gap:1.5mm;white-space:nowrap}
.sns-ops .ft-line{flex:1;border-bottom:0.3mm solid #000;height:3mm}
.sns-ops .color-note{font-size:8pt;font-style:italic;padding:0.6mm 0.6mm 0;color:#333}
@media print{
  html,body{background:#fff !important}
  .sns-ops *{print-color-adjust:exact;-webkit-print-color-adjust:exact;transform:none !important}
}
`

// Empty fields print as a blank line to write on by hand, not an em dash —
// the row's own dotted underline is already the "write here" cue, so a
// dash would read as "n/a" instead of "fill this in".
function DetailLine({ label, value }) {
  return (
    <div className="dl">
      <b>{label}:</b>
      <span>{value || '\u00A0'}</span>
    </div>
  )
}

function TimeLine({ label, value }) {
  return (
    <div className="dl">
      <b>{label}:</b>
      <span>{value ? formatTime(value) : '\u00A0'}</span>
    </div>
  )
}

// The PDF always prints several blank Dagdag lines so staff have somewhere
// to write one-off items by hand — padded up to a minimum, on top of
// whatever real ad-hoc items were already added in the app, never truncated.
const MIN_DAGDAG_PRINT_ROWS = 2
const blankDagdagRow = (i) => ({ id: `blank-dagdag-${i}`, label: '', is_highlighted: false, is_color_coded: false, alis: false, balik: false })

function ItemRow({ entry }) {
  return (
    <div className={`item-row${entry.is_highlighted ? ' hl' : ''}`}>
      <span className={`item-label${entry.label ? '' : ' blank'}`}>
        {entry.label}
        {entry.is_color_coded ? '*' : ''}
      </span>
      <span className="chks">
        <span className="bx">
          <i>{entry.alis ? <span className="chk">✓</span> : null}</i>
        </span>
        <span className="bx">
          <i>{entry.balik ? <span className="chk">✓</span> : null}</i>
        </span>
      </span>
    </div>
  )
}

function GroupBox({ title, entries }) {
  if (!entries || entries.length === 0) return null
  return (
    <div className="box">
      <div className="box-title">
        <span>{title}</span>
        <span className="grp-cols">
          <span>Alis</span>
          <span>Balik</span>
        </span>
      </div>
      <div className="box-body">
        {entries.map((entry) => (
          <ItemRow key={entry.id} entry={entry} />
        ))}
      </div>
    </div>
  )
}

/**
 * `entriesByGroup` — { dining, buffet_food, tables_chairs, styling, team,
 * tools, linis_uwi, dagdag } each an array of { id, label, is_highlighted,
 * is_color_coded, alis, balik }. All 66 items print every time — Styling is
 * never hidden, regardless of the booking's services. `checklist.color` is
 * the one event-level color used by the 5 color-coded Tables at Chairs
 * items (seat cover, table cloth, table topper, table napkin, ribbon) —
 * printed as a legend line below Styling.
 */
export default function OpsChecklistDocument({ booking, checklist, menuItems, captainName, entriesByGroup }) {
  const clientName = booking.clients?.name ?? booking.client_name ?? '—'
  const menuLines = (menuItems ?? []).map((item) => item.dish_name)
  const dagdagReal = entriesByGroup.dagdag ?? []
  const dagdagPrint =
    dagdagReal.length >= MIN_DAGDAG_PRINT_ROWS
      ? dagdagReal
      : [...dagdagReal, ...Array.from({ length: MIN_DAGDAG_PRINT_ROWS - dagdagReal.length }, (_, i) => blankDagdagRow(i))]

  return (
    <div className="sns-ops">
      <style>{OPS_STYLES}</style>
      <div className="pg">
        <div className="hdr">
          <h1>{BUSINESS.name}</h1>
          <h2>Operations Team Checklist</h2>
        </div>

        <div className="box">
          <div className="box-title">
            <span>Event Details</span>
          </div>
          <div className="box-body details-grid">
            <DetailLine label="Client" value={clientName} />
            <DetailLine label="Contact no." value={booking.clients?.phone} />
            <DetailLine label="Event type" value={booking.event_type} />
            <DetailLine label="Date" value={formatDate(booking.event_date)} />
            <DetailLine label="Venue / Address" value={booking.venue} />
            <DetailLine label="Landmark" value={checklist?.landmark} />
            <DetailLine label="No. of pax" value={booking.pax} />
            <DetailLine label="Package" value={booking.package_tier} />
            <DetailLine label="Motif / Theme" value={booking.event_motif} />
            <DetailLine label="Team Captain" value={captainName} />
            <DetailLine label="Driver" value={checklist?.driver_name} />
            <DetailLine label="Team" value={checklist?.team_name} />
          </div>
        </div>

        <div className="box">
          <div className="box-title">
            <span>Time (dapat ALL SET na 1 hour bago ang event start)</span>
          </div>
          <div className="box-body time-grid">
            <TimeLine label="Call time" value={checklist?.call_time} />
            <TimeLine label="Loading" value={checklist?.loading_time} />
            <TimeLine label="Alis ng food" value={checklist?.food_out_time} />
            <TimeLine label="Alis ng team" value={checklist?.team_out_time} />
            <TimeLine label="Dating sa venue" value={checklist?.arrival_time} />
            <TimeLine label="ALL SET" value={checklist?.all_set_time} />
            <TimeLine label="Event start" value={checklist?.event_start_time} />
            <TimeLine label="Event end" value={checklist?.event_end_time} />
            <TimeLine label="Pack up" value={checklist?.pack_up_time} />
          </div>
        </div>

        <div className="notes-grid">
          <div className="box">
            <div className="box-title">
              <span>Menu</span>
            </div>
            <div className="box-body notes-text">
              {menuLines.length > 0 ? menuLines.join(', ') : 'No confirmed menu items.'}
            </div>
          </div>
          <div className="box">
            <div className="box-title">
              <span>Client Requests / Notes</span>
            </div>
            <div className="box-body notes-text">{booking.special_requests || '\u00A0'}</div>
          </div>
        </div>

        <div className="items-row">
          <div className="items-col">
            <GroupBox title={OPS_CHECKLIST_GROUP_LABELS.dining} entries={entriesByGroup.dining} />
            <GroupBox title={OPS_CHECKLIST_GROUP_LABELS.buffet_food} entries={entriesByGroup.buffet_food} />
            <GroupBox title="Dagdag" entries={dagdagPrint} />
          </div>
          <div className="items-col">
            <GroupBox title={OPS_CHECKLIST_GROUP_LABELS.tables_chairs} entries={entriesByGroup.tables_chairs} />
            <GroupBox title={OPS_CHECKLIST_GROUP_LABELS.styling} entries={entriesByGroup.styling} />
            <p className="color-note">*Color coded. Kulay: {checklist?.color || booking.event_motif || '\u00A0'}</p>
          </div>
          <div className="items-col">
            <GroupBox title={OPS_CHECKLIST_GROUP_LABELS.team} entries={entriesByGroup.team} />
            <GroupBox title={OPS_CHECKLIST_GROUP_LABELS.tools} entries={entriesByGroup.tools} />
            <GroupBox title={OPS_CHECKLIST_GROUP_LABELS.linis_uwi} entries={entriesByGroup.linis_uwi} />
          </div>
        </div>

        <div className="ft">
          <span className="ft-item"><b>Loaded by:</b><span className="ft-line" /></span>
          <span className="ft-item"><b>Checked by:</b><span className="ft-line" /></span>
          <span className="ft-item"><b>Nawala / nabasag:</b><span className="ft-line" /></span>
          <span className="ft-item"><b>Captain signature:</b><span className="ft-line" /></span>
        </div>
      </div>
    </div>
  )
}
