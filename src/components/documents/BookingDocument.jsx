import { BUSINESS } from '../../lib/constants'
import { formatDate, formatTime } from '../../lib/utils'
import { getPaymentMilestones, getRemainingBalanceDisplay } from '../../lib/payments'
import { nowInManila } from '../../config/season'

// Reproduces references/contract/portal-contract-reference/contract-reference.html
// as a React component instead of a static file, so it can be filled with
// real booking data. Appearance, colors, and every word of the Terms and
// Conditions pages are copied as-is from that reference — only the blank
// fields and checkboxes are wired to data. All selectors are prefixed with
// .sns-doc so this stylesheet can never leak onto (or be affected by) any
// other page; it's injected as a <style> tag that only exists in the DOM
// while this component is mounted (see PrintPortal).
const DOCUMENT_STYLES = `
@font-face{font-family:'Cormorant Garamond';font-style:normal;font-weight:600;src:url('/fonts/contract/CormorantGaramond-600.woff2') format('woff2');font-display:swap}
@font-face{font-family:'Cormorant Garamond';font-style:normal;font-weight:700;src:url('/fonts/contract/CormorantGaramond-700.woff2') format('woff2');font-display:swap}
@font-face{font-family:'Montserrat';font-style:normal;font-weight:400;src:url('/fonts/contract/Montserrat-400.woff2') format('woff2');font-display:swap}
@font-face{font-family:'Montserrat';font-style:normal;font-weight:600;src:url('/fonts/contract/Montserrat-600.woff2') format('woff2');font-display:swap}
@font-face{font-family:'Montserrat';font-style:normal;font-weight:700;src:url('/fonts/contract/Montserrat-700.woff2') format('woff2');font-display:swap}
@page{size:letter;margin:0}
.sns-doc{background:#fff}
.sns-doc .pg{width:816px;height:1056px;box-sizing:border-box;background:#FFFFFF;font-family:Montserrat,sans-serif;color:#1F1A17;position:relative;overflow:hidden;display:flex;flex-direction:column;page-break-after:always}
.sns-doc .pg.pg-flow{height:auto;min-height:1056px;overflow:visible}
.sns-doc .tb tr{page-break-inside:avoid}
.sns-doc .bd{padding:0 44px;display:flex;flex-direction:column;gap:12px;flex:1}
.sns-doc .sh{display:flex;align-items:center;gap:10px;background:#B3121A;color:#fff;height:26px;padding:0 12px;font-weight:600;font-size:12px;letter-spacing:.16em;text-transform:uppercase;border-bottom:2px solid #C9A24F}
.sns-doc .sh b{color:#E8D3A0;font-family:'Cormorant Garamond',serif;font-size:16px;letter-spacing:.04em}
.sns-doc .g{display:grid;gap:8px 18px;padding-top:6px}
.sns-doc .f{display:flex;flex-direction:column;gap:2px}
.sns-doc .l{font-weight:600;font-size:11.5px;letter-spacing:.06em;text-transform:uppercase;color:#6B1014}
.sns-doc .v{height:22px;border-bottom:1px solid #3a302a;display:flex;align-items:flex-end;padding-bottom:1px;font-size:13px;font-weight:600;color:#1F1A17;font-family:Montserrat,sans-serif;overflow:hidden;white-space:nowrap}
.sns-doc .cb{display:flex;align-items:center;gap:7px;font-size:12.5px;line-height:1.25}
.sns-doc .bx{width:13px;height:13px;border:1.5px solid #3a302a;background:#fff;flex:none;box-sizing:border-box;display:flex;align-items:center;justify-content:center}
.sns-doc .chk{display:block;font-size:11px;font-weight:700;line-height:1;color:#B3121A}
.sns-doc .ft{margin:0 44px;padding:8px 0 16px;border-top:2px solid #C9A24F;display:flex;justify-content:space-between;font-size:11.5px;color:#4a3f38;gap:12px}
.sns-doc .cl{font-size:12.5px;line-height:1.5;margin:0;padding-left:16px}
.sns-doc .cl li{margin-bottom:2px}
.sns-doc .ct{font-family:'Cormorant Garamond',serif;font-weight:700;font-size:19px;color:#B3121A;margin:0 0 4px;display:flex;gap:8px;align-items:baseline;border-bottom:1px solid #C9A24F;padding-bottom:2px}
.sns-doc .ct i{font-style:normal;font-size:13px;font-family:Montserrat,sans-serif;font-weight:700;color:#fff;background:#B3121A;border-radius:3px;padding:1px 6px}
.sns-doc .tb{width:100%;border-collapse:collapse;font-size:12.5px}
.sns-doc .tb td,.sns-doc .tb th{border:1px solid #8a7a6a;padding:4px 8px;text-align:left}
.sns-doc .tb th{background:#F6EEDC;font-size:11.5px;letter-spacing:.06em;text-transform:uppercase;color:#6B1014}
.sns-doc .co{background:#FDF2F2;border:1.5px solid #B3121A;padding:8px 12px;font-size:12.5px;line-height:1.45}
.sns-doc .wm{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;pointer-events:none;z-index:50}
.sns-doc .wm span{font-family:Montserrat,sans-serif;font-weight:700;font-size:120px;color:#B3121A;opacity:.14;transform:rotate(-30deg);letter-spacing:.1em}
@media print{
  html,body{background:#fff !important}
  .sns-doc *{print-color-adjust:exact;-webkit-print-color-adjust:exact}
}
`

const MENU_LIST = [
  {
    name: 'Pork Dishes',
    dishes: [
      'Pork Hamonado',
      'Pork Asado',
      'Creamy Menudo in Butter',
      'Filipino Menudo',
      'Hickory Pork',
      'Crispy Pork Kare-Kare',
      'Kapampangan Asadong Matua',
    ],
  },
  {
    name: 'Chicken Dishes',
    dishes: [
      'Chicken Alexander',
      'Creamy Chicken with Pineapples',
      'Chicken Pastel',
      'Chinese Style Roasted Chicken',
      'Chicken Afritada',
      'Chicken Buffalo',
      'Chicken Rosemary',
      'Chicken BBQ',
    ],
  },
  {
    name: 'Beef Dishes',
    dishes: [
      'Beef Broccoli',
      'Beef Caldereta',
      'Creamy Beef in Mushroom',
      'Beef Salpicao',
      'Beef Kare-Kare',
      'Beef Pares (Chinese Spice)',
    ],
  },
  {
    name: 'Pasta and Noodles',
    dishes: [
      'Filipino Spaghetti',
      'Italian Spaghetti (a bit sour)',
      'Carbonara',
      'Tuna Carbonara',
      'Chicken Alfredo',
      'Pancit Grande (any pancit by request)',
      'Pesto Pasta',
      'Charlie Chan Pasta',
    ],
  },
  {
    name: 'Vegetable Dishes',
    dishes: [
      'Mixed Veggies',
      'Chopsuey (Creamy or Original)',
      'Caesar Salad',
      'Lumpiang Gulay',
      'Stir-Fry Mongolian Vegetables',
      'Tofu with Beans in Oyster Sauce',
    ],
  },
  {
    name: 'Fish and Seafood',
    dishes: [
      'Fish Fillet in White Sauce',
      'Fish Fillet in Sweet and Sour Sauce',
      'Fish Fillet in Sweet Lemon Sauce',
      'Fish Fillet in Thousand Island Sauce',
      'Fish Fillet and Tofu in Oyster Sauce',
      'Mixed Seafood in Butter and Garlic',
    ],
  },
  {
    name: 'Juice and Drinks',
    dishes: ['Blue Lemonade', 'Red Tea', 'Lemon Iced Tea', 'Cucumber Lemonade', 'Black Gulaman'],
  },
  {
    name: 'Desserts',
    dishes: [
      'Panna Cotta',
      'Buko Pandan',
      'Mango Tapioca',
      'Coffee Jelly',
      'Fruit Salad',
      'Ube Jelly Tapioca',
      'Strawberry Jelly Tapioca',
      'Choco Jelly Tapioca',
    ],
  },
]

// Ticked from booking.package_tier — a dedicated field (set via
// PackageTierCard in the admin drawer), separate from booking.menu_package
// ("Package 1".."Package 4", the unrelated admin-quoting label).
const PACKAGE_TIERS = ['Bronze', 'Silver', 'Gold', 'Custom']

// Admin queries return `booking.clients.{name,phone,address}`, while the
// client-portal RPC returns flat `booking.client_*` fields — same
// normalization used by the old src/lib/pdf.js generators.
function getClientInfo(booking) {
  if (booking.clients) {
    return {
      name: booking.clients.name ?? '',
      phone: booking.clients.phone ?? '',
      address: booking.clients.address ?? '',
    }
  }
  return {
    name: booking.client_name ?? '',
    phone: booking.client_phone ?? '',
    address: booking.client_address ?? '',
  }
}

function hasCatering(booking) {
  return (booking.services ?? ['catering']).includes('catering')
}

function normalize(text) {
  return (text ?? '').trim().toLowerCase()
}

function formatPeso(amount) {
  const value = Number(amount)
  if (!Number.isFinite(value)) return ''
  return `₱${value.toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

function Check({ checked }) {
  return <span className="bx">{checked ? <span className="chk">✓</span> : null}</span>
}

function Val({ children }) {
  return <div className="v">{children}</div>
}

function Field({ label, value, span }) {
  return (
    <div className="f" style={span ? { gridColumn: `span ${span}` } : undefined}>
      <span className="l">{label}</span>
      <Val>{value}</Val>
    </div>
  )
}

const STATUS_COLORS = {
  UNPAID: '#B3121A',
  PARTIAL: '#B98B3E',
  'FULLY PAID': '#2d6a4f',
}

function StatusPill({ children, color }) {
  return (
    <span
      style={{
        display: 'inline-block',
        padding: '3px 10px',
        borderRadius: 3,
        fontSize: 11,
        fontWeight: 700,
        letterSpacing: '.08em',
        textTransform: 'uppercase',
        color: '#fff',
        background: color,
      }}
    >
      {children}
    </span>
  )
}

// Page 6's content — `milestones` comes from the single getPaymentMilestones()
// helper (built on getPaymentSummary()) shared with the client portal's
// Payment Status card, so the two never disagree. Lives on its own page
// (rather than appended to Page 1) because its itemized list can grow
// arbitrarily with the number of payments received.
function PaymentScheduleAndHistory({ milestones }) {
  const asOfLabel = nowInManila().toLocaleDateString('en-PH', { year: 'numeric', month: 'long', day: 'numeric' })
  const remainingBalanceDisplay = getRemainingBalanceDisplay(milestones.remainingBalance)

  return (
    <>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
        <StatusPill color={STATUS_COLORS[milestones.status]}>{milestones.status}</StatusPill>
        {milestones.overdue && <StatusPill color="#B3121A">OVERDUE</StatusPill>}
        <span style={{ fontSize: 11, color: '#6B1014' }}>as of {asOfLabel}</span>
      </div>

      <div>
        <div className="sh">
          <b>07</b>
          <span>Payment Schedule</span>
        </div>
        <table className="tb" style={{ marginTop: 8 }}>
          <tbody>
            <tr>
              <th>Payment</th>
              <th>Amount (₱)</th>
              <th>Due</th>
              <th>Status</th>
            </tr>
            {milestones.milestones.map((m) => (
              <tr key={m.key}>
                <td>{m.label}</td>
                <td>{formatPeso(m.amount)}</td>
                <td>{m.due}</td>
                <td style={{ color: m.paid ? '#2d6a4f' : '#B3121A', fontWeight: 700 }}>
                  {m.paid ? 'PAID' : 'UNPAID'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div>
        <div className="sh">
          <b>08</b>
          <span>Payment History</span>
        </div>
        <table className="tb" style={{ marginTop: 8 }}>
          <tbody>
            <tr>
              <th>Date</th>
              <th>Amount</th>
              <th>Method</th>
              <th>Reference No.</th>
            </tr>
            {milestones.payments.length === 0 ? (
              <tr>
                <td colSpan={4} style={{ textAlign: 'center', fontStyle: 'italic', color: '#6a5c52' }}>
                  No payments received yet.
                </td>
              </tr>
            ) : (
              milestones.payments.map((p) => (
                <tr key={p.id}>
                  <td>{p.paid_at ? formatDate(String(p.paid_at).slice(0, 10)) : '—'}</td>
                  <td>{formatPeso(p.amount)}</td>
                  <td>{p.payment_method || '—'}</td>
                  <td>{p.reference_number || '—'}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <div className="g" style={{ gridTemplateColumns: 'repeat(3,minmax(0,1fr))', paddingTop: 2 }}>
        <Field label="Total Paid (₱)" value={formatPeso(milestones.totalPaid)} />
        <Field label={`${remainingBalanceDisplay.label} (₱)`} value={formatPeso(remainingBalanceDisplay.amount)} />
        <Field
          label="Balance Due Date"
          value={milestones.balanceDueDate ? formatDate(milestones.balanceDueDate) : ''}
        />
      </div>
    </>
  )
}

function PageFooter({ page }) {
  return (
    <div className="ft">
      <span>
        {BUSINESS.name} &middot; {BUSINESS.address} &middot; {BUSINESS.phone}
      </span>
      <span style={{ whiteSpace: 'nowrap' }}>Page {page} of 6 &nbsp;&middot;&nbsp; Client initials: ______</span>
    </div>
  )
}

function Watermark({ show }) {
  if (!show) return null
  return (
    <div className="wm">
      <span>DEMO</span>
    </div>
  )
}

function PlainHeader({ title, subtitle }) {
  return (
    <div
      style={{
        height: 96,
        background: '#fff',
        borderBottom: '4px solid #B3121A',
        boxShadow: '0 4px 0 #fff,0 6px 0 #C9A24F',
        display: 'flex',
        alignItems: 'center',
        gap: 18,
        padding: '0 44px',
        flex: 'none',
      }}
    >
      <img
        src="/documents/logo-red.png"
        alt="Savor and Style Catering logo"
        style={{ width: 64, height: 64, objectFit: 'contain' }}
      />
      <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
        <h1
          style={{
            margin: 0,
            fontFamily: "'Cormorant Garamond',serif",
            fontWeight: 700,
            fontSize: 36,
            letterSpacing: '.1em',
            color: '#B3121A',
            lineHeight: 1,
          }}
        >
          {title}
        </h1>
        <div
          style={{
            fontSize: 11.5,
            letterSpacing: '.14em',
            textTransform: 'uppercase',
            color: '#7a5c1e',
            fontWeight: 600,
          }}
        >
          {subtitle}
        </div>
      </div>
    </div>
  )
}

export default function BookingDocument({ booking, menuItems = [], payments = [], watermark = false }) {
  const client = getClientInfo(booking)
  const catering = hasCatering(booking)
  const confirmedDishNames = new Set(
    menuItems.filter((item) => item.status === 'confirmed').map((item) => normalize(item.dish_name))
  )
  const freebies = booking.freebies ?? []
  const hasCakeTable = freebies.some((f) => normalize(f.name) === 'cake table')
  const hasBackdropFreebie = freebies.some((f) => normalize(f.name).includes('backdrop'))
  const hasStyling = (booking.services ?? []).includes('styling')
  const milestones = getPaymentMilestones(booking, payments)

  return (
    <div className="sns-doc">
      <style>{DOCUMENT_STYLES}</style>

      {/* Page 1 — Booking Form */}
      <div className="pg">
        <Watermark show={watermark} />
        <div
          style={{
            height: 108,
            background: '#fff',
            borderBottom: '4px solid #B3121A',
            boxShadow: '0 4px 0 #fff,0 6px 0 #C9A24F',
            display: 'flex',
            alignItems: 'center',
            gap: 18,
            padding: '0 44px',
            flex: 'none',
          }}
        >
          <img
            src="/documents/logo-red.png"
            alt="Savor and Style Catering logo"
            style={{ width: 76, height: 76, objectFit: 'contain' }}
          />
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <h1
              style={{
                margin: 0,
                fontFamily: "'Cormorant Garamond',serif",
                fontWeight: 700,
                fontSize: 42,
                letterSpacing: '.1em',
                color: '#B3121A',
                lineHeight: 1,
              }}
            >
              BOOKING FORM
            </h1>
            <div
              style={{
                fontSize: 11.5,
                letterSpacing: '.14em',
                textTransform: 'uppercase',
                color: '#7a5c1e',
                fontWeight: 600,
              }}
            >
              Savor and Style Catering Services &middot; Formerly Estrella&rsquo;s Catering Services
            </div>
          </div>
          <div style={{ marginLeft: 'auto', display: 'flex', flexDirection: 'column', gap: 2, width: 170 }}>
            <span
              style={{ fontSize: 11.5, letterSpacing: '.1em', textTransform: 'uppercase', color: '#7a5c1e', fontWeight: 600 }}
            >
              Booking No.
            </span>
            <Val>{booking.booking_code}</Val>
          </div>
        </div>

        <div className="bd" style={{ paddingTop: 10, gap: 8 }}>
          <div className="sh">
            <b>01</b>
            <span>Client Information</span>
          </div>
          <div className="g" style={{ gridTemplateColumns: 'repeat(2,minmax(0,1fr))' }}>
            <Field label="Client Name" value={client.name} />
            <Field label="Contact No." value={client.phone} />
            <Field label="Client Address" value={client.address} span={2} />
          </div>

          <div className="sh">
            <b>02</b>
            <span>Event Information</span>
          </div>
          <div className="g" style={{ gridTemplateColumns: 'repeat(3,minmax(0,1fr))' }}>
            <Field label="Event Type" value={booking.event_type} />
            <Field label="Date of Event" value={formatDate(booking.event_date)} />
            <Field label="Event Start Time" value={formatTime(booking.event_time)} />
            <Field label="Number of Guests" value={booking.pax ?? ''} />
            <Field label="Theme / Motif" value={booking.event_motif} span={2} />
          </div>

          <div className="sh">
            <b>03</b>
            <span>Venue Information</span>
          </div>
          <div className="g" style={{ gridTemplateColumns: 'repeat(3,minmax(0,1fr))' }}>
            <Field label="Name of Venue" value={booking.venue} span={2} />
            <Field label="Venue Contact No." value={booking.venue_contact_number} />
            <Field label="Pin Location / Address" value={booking.venue_pin_location} span={2} />
            <Field label="Access Time" value={booking.venue_access_time} />
          </div>

          <div className="sh">
            <b>04</b>
            <span>Menu Package</span>
          </div>
          <div style={{ paddingTop: 8, display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ display: 'flex', gap: 28, alignItems: 'center' }}>
              <span className="l">Package</span>
              {PACKAGE_TIERS.map((tier) => (
                <div className="cb" key={tier}>
                  <Check checked={normalize(booking.package_tier) === normalize(tier)} />
                  <span>{tier}</span>
                </div>
              ))}
            </div>
            <div className="g" style={{ gridTemplateColumns: 'repeat(3,minmax(0,1fr))', paddingTop: 0 }}>
              <Field label="Price per Head (₱)" value="" />
              <Field label="Menu choices: tick dishes on the Menu List (Page 2)" value="" span={2} />
            </div>
          </div>

          <div className="sh">
            <b>05</b>
            <span>Payments</span>
          </div>
          <div className="g" style={{ gridTemplateColumns: 'repeat(3,minmax(0,1fr))' }}>
            <Field label="Total Contract Cost (₱)" value={formatPeso(booking.total_amount)} />
            <Field label="Reservation Fee (₱5,000)" value={formatPeso(booking.reservation_fee)} />
            <Field
              label="50% Downpayment (includes Reservation Fee) (₱)"
              value={formatPeso(milestones.downpaymentTarget)}
            />
          </div>
          <p style={{ margin: 0, fontSize: 11.5, lineHeight: 1.3, color: '#4a3f38' }}>
            Reservation {formatPeso(milestones.reservationFee)} + Additional downpayment{' '}
            {formatPeso(milestones.additionalDownpayment)} = {formatPeso(milestones.downpaymentTarget)} &middot;
            Balance at event: {formatPeso(milestones.balanceAtEvent)}
          </p>
          <div style={{ display: 'flex', gap: 18, flexWrap: 'wrap', alignItems: 'center', paddingTop: 2 }}>
            <span className="l">Paid via</span>
            <div className="cb">
              <Check checked={milestones.paymentMethods.has('bank transfer')} />
              <span>Bank Transfer</span>
            </div>
            <div className="cb">
              <Check checked={milestones.paymentMethods.has('gcash') || milestones.paymentMethods.has('maya')} />
              <span>GCash / Maya</span>
            </div>
            <div className="cb">
              <Check checked={milestones.paymentMethods.has('credit card')} />
              <span>Credit Card (+3.5%)</span>
            </div>
            <div className="cb">
              <Check checked={milestones.paymentMethods.has('check')} />
              <span>Check</span>
            </div>
            <div className="cb">
              <Check checked={milestones.paymentMethods.has('cash')} />
              <span>Cash</span>
            </div>
          </div>

          <div className="sh">
            <b>06</b>
            <span>Inclusions, Requests and Notes</span>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,minmax(0,1fr))', gap: '8px 18px', paddingTop: 8 }}>
            <div className="cb">
              <Check checked={catering} />
              <span>Tables and chairs with cloths</span>
            </div>
            <div className="cb">
              <Check checked={catering} />
              <span>Complete flatware and silverware</span>
            </div>
            <div className="cb">
              <Check checked={catering} />
              <span>Waiter service and food servers</span>
            </div>
            <div className="cb">
              <Check checked={catering} />
              <span>Water and ice</span>
            </div>
            <div className="cb">
              <Check checked={catering} />
              <span>Steamed rice</span>
            </div>
            <div className="cb">
              <Check checked={hasCakeTable} />
              <span>Cake table</span>
            </div>
            <div className="cb">
              <Check checked={false} />
              <span>
                Client has lechon?{' '}
                {booking.lechon_chopping ? (
                  <>
                    <b>Yes</b> / No
                  </>
                ) : (
                  <>
                    Yes / <b>No</b>
                  </>
                )}
              </span>
            </div>
            <div className="cb">
              <Check checked={hasStyling || hasBackdropFreebie} />
              <span>Event backdrop and styling</span>
            </div>
            <div className="cb">
              <Check checked={false} />
              <span>Other: ____________</span>
            </div>
          </div>
          <div className="g" style={{ gridTemplateColumns: '1fr', paddingTop: 2 }}>
            <Field label="Special requests / notes" value={booking.special_requests} />
            <div className="v" />
          </div>
        </div>
        <PageFooter page={1} />
      </div>

      {/* Page 2 — Menu List */}
      <div className="pg">
        <Watermark show={watermark} />
        <PlainHeader title="MENU LIST" subtitle="Tick your choices &middot; Final menu confirmed 2&ndash;3 days before your event" />
        <div className="bd" style={{ paddingTop: 14, gap: 14 }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2,minmax(0,1fr))', gap: '12px 28px' }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {MENU_LIST.slice(0, 3).map((group) => (
                <MenuGroup key={group.name} group={group} confirmedDishNames={confirmedDishNames} />
              ))}
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {MENU_LIST.slice(3, 6).map((group) => (
                <MenuGroup key={group.name} group={group} confirmedDishNames={confirmedDishNames} />
              ))}
            </div>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2,minmax(0,1fr))', gap: '12px 28px' }}>
            {MENU_LIST.slice(6, 8).map((group) => (
              <MenuGroup key={group.name} group={group} confirmedDishNames={confirmedDishNames} />
            ))}
          </div>
          <div className="co" style={{ marginTop: 'auto' }}>
            <b>Good to know:</b> Steamed rice, water and ice are included. Menu availability depends on market
            supply, and late changes are subject to availability. Special dish in mind? Write it here:
            ______________________________________
          </div>
        </div>
        <PageFooter page={2} />
      </div>

      {/* Page 3 — Terms and Conditions, Part 1 */}
      <div className="pg">
        <Watermark show={watermark} />
        <PlainHeader title="TERMS AND CONDITIONS" subtitle="Catering Service Contract and Agreement &middot; Part 1 of 3" />
        <div className="bd" style={{ paddingTop: 14, gap: 14 }}>
          <p style={{ margin: 0, fontSize: 12.5, lineHeight: 1.5 }}>
            This Agreement is between <b>Savor and Style Catering Services</b> (the &ldquo;Caterer&rdquo;) and the
            Client named on the Booking Form (Page 1). Please read every term. They protect both of us and keep
            your event running smoothly.
          </p>

          <div>
            <div className="ct">
              <i>1</i>Reservation and Booking
            </div>
            <ul className="cl">
              <li>
                A <b>₱5,000 reservation fee</b> is due when you sign. It secures your event date.
              </li>
              <li>
                The fee is <b>non-refundable</b>, but it is deducted from your total contract cost.
              </li>
              <li>
                Your booking is <b>not confirmed</b> until payment is received.
              </li>
            </ul>
          </div>

          <div>
            <div className="ct">
              <i>2</i>Payment Schedule
            </div>
            <table className="tb">
              <tbody>
                <tr>
                  <th>Payment</th>
                  <th>Amount</th>
                  <th>When it is due</th>
                </tr>
                <tr>
                  <td>Reservation fee</td>
                  <td>₱5,000</td>
                  <td>Upon signing this contract</td>
                </tr>
                <tr>
                  <td>Downpayment</td>
                  <td>50% of contract cost</td>
                  <td>2&ndash;3 weeks before the event</td>
                </tr>
                <tr>
                  <td>Full balance</td>
                  <td>Remaining amount</td>
                  <td>On or before the event day</td>
                </tr>
              </tbody>
            </table>
            <div className="co" style={{ marginTop: 8 }}>
              <b>Important:</b> Once the food has been served, the Client owes the full contract amount, even if a
              balance remains. The Caterer may decide not to set up or serve if payment terms are not followed.
            </div>
          </div>

          <div>
            <div className="ct">
              <i>3</i>Accepted Payment Methods
            </div>
            <ul className="cl">
              <li>Bank transfer (any bank) &middot; GCash or Maya &middot; Cash</li>
              <li>
                Credit card: straight payment only, with a <b>3.5% terminal fee</b>
              </li>
              <li>
                Check: payable to <b>Van Joseph Estrella</b>
              </li>
              <li>Please send a clear screenshot or photo of your proof of payment so we can update your booking quickly.</li>
            </ul>
          </div>

          <div>
            <div className="ct">
              <i>4</i>Menu and Guest Count
            </div>
            <ul className="cl">
              <li>
                Confirm your final menu <b>2&ndash;3 days before</b> the event.
              </li>
              <li>Menu availability depends on market supply. Late changes depend on availability.</li>
              <li>
                The final guest count <b>cannot be reduced</b>. Additional guests are charged accordingly.
              </li>
            </ul>
          </div>

          <div>
            <div className="ct">
              <i>5</i>Service Time and Extra Fees
            </div>
            <table className="tb">
              <tbody>
                <tr>
                  <th>Item</th>
                  <th>Fee</th>
                </tr>
                <tr>
                  <td>Standard service time</td>
                  <td>5 hours</td>
                </tr>
                <tr>
                  <td>Additional service hours</td>
                  <td>₱1,000 per hour</td>
                </tr>
                <tr>
                  <td>Lechon chopping (if applicable)</td>
                  <td>₱400</td>
                </tr>
                <tr>
                  <td>Floor / hauling fee</td>
                  <td>₱70 per waiter, per floor</td>
                </tr>
              </tbody>
            </table>
            <div style={{ fontSize: 12.5, marginTop: 6, lineHeight: 1.5 }}>
              Staff gratuity is <b>not included</b> in the price. Tips are optional and may be given directly to our
              staff.
            </div>
          </div>
        </div>
        <PageFooter page={3} />
      </div>

      {/* Page 4 — Terms and Conditions, Part 2 */}
      <div className="pg">
        <Watermark show={watermark} />
        <PlainHeader title="TERMS AND CONDITIONS" subtitle="Catering Service Contract and Agreement &middot; Part 2" />
        <div className="bd" style={{ paddingTop: 14, gap: 14 }}>
          <div>
            <div className="ct">
              <i>6</i>Change of Event Date or Venue
            </div>
            <ul className="cl">
              <li>Your contract amount can be moved to another date or event, subject to availability.</li>
              <li>Please tell us right away about any change.</li>
            </ul>
          </div>

          <div>
            <div className="ct">
              <i>7</i>Rentals, Loss and Damage
            </div>
            <ul className="cl">
              <li>The Client is responsible for all rented items.</li>
              <li>Any loss or damage will be charged to the Client.</li>
              <li>
                Catering items are taken back after the event. If you wish to leave items at the venue, this is{' '}
                <b>discussed and agreed internally</b> with the Caterer.
              </li>
            </ul>
          </div>

          <div>
            <div className="ct">
              <i>8</i>Outside Food and Suppliers
            </div>
            <ul className="cl">
              <li>
                We are responsible only for the food and drinks <b>we prepare</b>.
              </li>
              <li>We are not liable for food poisoning, allergic reactions or health issues from food or drinks provided by outside sources.</li>
            </ul>
          </div>

          <div>
            <div className="ct">
              <i>9</i>Liability
            </div>
            <ul className="cl">
              <li>The Caterer is not liable for damages unless caused by willful negligence.</li>
              <li>The Client is responsible for guest behavior, venue conditions and event-related risks.</li>
            </ul>
          </div>

          <div>
            <div className="ct">
              <i>10</i>Lawful Events
            </div>
            <ul className="cl">
              <li>The Client agrees to follow all laws and venue rules.</li>
              <li>No refund is given for events canceled because of unlawful activities.</li>
            </ul>
          </div>

          <div>
            <div className="ct">
              <i>11</i>Concerns and Social Media
            </div>
            <ul className="cl">
              <li>
                If you have a concern or complaint, please tell us <b>privately first</b> so we can review and fix
                it.
              </li>
              <li>Both parties agree not to post negative, misleading or defamatory content online without prior notice and discussion.</li>
              <li>We promise to handle every concern professionally and in good faith.</li>
              <li>A public statement proven false or defamatory may lead to legal action under Philippine law.</li>
            </ul>
          </div>

          <div>
            <div className="ct">
              <i>12</i>Other Terms
            </div>
            <ul className="cl">
              <li>Tents may be required for outdoor venues, at the Client&rsquo;s expense.</li>
              <li>The Caterer is not liable for alcoholic drinks supplied by the Client.</li>
              <li>Venue corkage fees and security deposits are paid by the Client.</li>
              <li>
                <b>No-refund policy.</b> Any concern will be settled professionally.
              </li>
            </ul>
          </div>

          <div>
            <div className="ct">
              <i>13</i>Amendments and Governing Law
            </div>
            <ul className="cl">
              <li>Any change to this Agreement must be in writing and agreed by both parties.</li>
              <li>This Agreement is governed by the laws of the Republic of the Philippines.</li>
            </ul>
          </div>
        </div>
        <PageFooter page={4} />
      </div>

      {/* Page 5 — Delivery and Signatures */}
      <div className="pg">
        <Watermark show={watermark} />
        <PlainHeader title="DELIVERY AND SIGNATURES" subtitle="Catering Service Contract and Agreement &middot; Part 3" />
        <div className="bd" style={{ paddingTop: 14, gap: 14 }}>
          <div>
            <div className="ct">
              <i>14</i>Delivery of Services and Payment
            </div>
            <p style={{ margin: '0 0 6px', fontSize: 12.5, lineHeight: 1.5 }}>
              All services in this contract (food, catering equipment, waiters and decorations) count as{' '}
              <b>delivered</b> once they are at the venue on the agreed date and time. The Client then agrees to pay
              the <b>total contract amount in full</b>.
            </p>
            <p style={{ margin: '0 0 4px', fontSize: 12.5, lineHeight: 1.5 }}>No refund, credit or discount will be given because of:</p>
            <ul className="cl">
              <li>Opinions on the quality or presentation of the services</li>
              <li>Changes in event circumstances after delivery</li>
              <li>Negative reviews or public statements by guests</li>
            </ul>
            <p style={{ margin: '6px 0 0', fontSize: 12.5, lineHeight: 1.5 }}>
              We welcome feedback from the Client directly. Complaints or remarks from guests (third parties) are
              not grounds to withhold payment, to dispute the contract, or to make claims against Savor and Style
              Catering Services.
            </p>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div className="ct">Before you sign, please confirm</div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: 6 }}>
              <div className="cb">
                <span className="bx" />
                <span>I have checked my event date, venue and guest count on the Booking Form.</span>
              </div>
              <div className="cb">
                <span className="bx" />
                <span>I have ticked my dishes on the Menu List and understand the final menu is confirmed 2&ndash;3 days before the event.</span>
              </div>
              <div className="cb">
                <span className="bx" />
                <span>I understand the payment schedule, the ₱5,000 non-refundable reservation fee and the extra fees.</span>
              </div>
              <div className="cb">
                <span className="bx" />
                <span>I have read and agree to all terms in this Agreement.</span>
              </div>
            </div>
          </div>

          <div
            style={{
              background: '#B3121A',
              borderBottom: '2px solid #C9A24F',
              color: '#fff',
              padding: '6px 12px',
              fontWeight: 600,
              fontSize: 12,
              letterSpacing: '.16em',
              textTransform: 'uppercase',
            }}
          >
            Agreement Confirmation
          </div>
          <p style={{ margin: 0, fontSize: 12.5, lineHeight: 1.5 }}>
            By signing below, both parties confirm that they have read, understood and agreed to all the terms
            above.
          </p>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2,minmax(0,1fr))', gap: 28 }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
              <div style={{ height: 56, borderBottom: '1.5px solid #1F1A17' }} />
              <span className="l">Client signature</span>
              <span style={{ fontSize: 12, color: '#4a3f38' }}>Client</span>
              <div style={{ display: 'flex', gap: 8, alignItems: 'flex-end', marginTop: 6 }}>
                <span className="l">Printed name</span>
                <div className="v" style={{ flex: 1 }} />
              </div>
              <div style={{ display: 'flex', gap: 8, alignItems: 'flex-end', marginTop: 2 }}>
                <span className="l">Date</span>
                <div className="v" style={{ flex: 1 }} />
              </div>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
              <div style={{ height: 56, borderBottom: '1.5px solid #1F1A17' }} />
              <span className="l">Authorized representative</span>
              <span style={{ fontSize: 12, color: '#4a3f38' }}>Savor and Style Catering Services</span>
              <div style={{ display: 'flex', gap: 8, alignItems: 'flex-end', marginTop: 6 }}>
                <span className="l">Printed name</span>
                <div className="v" style={{ flex: 1 }} />
              </div>
              <div style={{ display: 'flex', gap: 8, alignItems: 'flex-end', marginTop: 2 }}>
                <span className="l">Date</span>
                <div className="v" style={{ flex: 1 }} />
              </div>
            </div>
          </div>

          <div style={{ border: '1.5px dashed #8a7a6a', padding: '10px 12px', marginTop: 'auto' }}>
            <div className="l" style={{ marginBottom: 6 }}>
              For office use only
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,minmax(0,1fr))', gap: '10px 18px' }}>
              <Field label="Date booked" value="" />
              <Field label="Booked by" value="" />
              <Field label="Contract No." value="" />
            </div>
          </div>
        </div>
        <PageFooter page={5} />
      </div>

      {/* Page 6 — Statement of Account (own page since its itemized list can grow with payment count) */}
      <div className="pg pg-flow">
        <Watermark show={watermark} />
        <PlainHeader title="STATEMENT OF ACCOUNT" subtitle="Live payment schedule and history" />
        <div className="bd" style={{ paddingTop: 14, gap: 14 }}>
          <PaymentScheduleAndHistory milestones={milestones} />
        </div>
        <PageFooter page={6} />
      </div>
    </div>
  )
}

function MenuGroup({ group, confirmedDishNames }) {
  return (
    <div>
      <div className="ct">{group.name}</div>
      {group.dishes.map((dish) => (
        <div className="cb" key={dish} style={{ padding: '2px 0', fontSize: 12.5 }}>
          <Check checked={confirmedDishNames.has(normalize(dish))} />
          <span>{dish}</span>
        </div>
      ))}
    </div>
  )
}
