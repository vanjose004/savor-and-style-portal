import { jsPDF } from 'jspdf'
import autoTable from 'jspdf-autotable'
import html2canvas from 'html2canvas'
import { BUSINESS, PAYMENT_TYPE_LABELS, STAFF_ROLE_LABELS, CREDIT_CARD_FEE_RATE } from './constants'
import { formatDate, formatDateTime } from './utils'
import { CATERING_BUNDLED_DISHES, CATERING_INCLUSIONS, COORDINATION_FEE_LABEL } from './customPackage'

const PAGE_WIDTH = 210
const PAGE_HEIGHT = 297
const MARGIN = 18
const CONTENT_WIDTH = PAGE_WIDTH - MARGIN * 2
const LINE_HEIGHT = 5

// Brand palette (from src/index.css), as jsPDF RGB triples.
const COLOR_WINE = [90, 10, 18]
const COLOR_CREAM = [251, 243, 228]
const COLOR_WARM_WHITE = [253, 250, 244]
const COLOR_WINE_MUTED = [214, 194, 196]
const COLOR_GOLD = [228, 196, 120]
const COLOR_TEXT_DARK = [26, 26, 26]
const COLOR_TEXT_MUTED = [107, 107, 107]
const COLOR_SUCCESS = [45, 106, 79]

// jsPDF's standard fonts can't render the peso sign (₱) or other symbols
// outside WinAnsi encoding, so PDF output spells out "PHP" instead.
function formatPhp(amount) {
  const value = Number(amount) || 0
  return `PHP ${value.toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

// /logo.png is optional — cache the decoded result (or `null` if missing) so
// repeat PDF generations don't re-fetch.
let cachedLogo
async function loadLogo() {
  if (cachedLogo !== undefined) return cachedLogo

  try {
    const response = await fetch('/logo.png')
    if (!response.ok) throw new Error('Logo not found')

    const bytes = new Uint8Array(await response.arrayBuffer())
    // PNG IHDR chunk stores width/height as big-endian uint32s at bytes 16-23.
    const width = (bytes[16] << 24) | (bytes[17] << 16) | (bytes[18] << 8) | bytes[19]
    const height = (bytes[20] << 24) | (bytes[21] << 16) | (bytes[22] << 8) | bytes[23]

    let binary = ''
    const chunkSize = 0x8000
    for (let i = 0; i < bytes.length; i += chunkSize) {
      binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunkSize))
    }

    cachedLogo = { dataUrl: `data:image/png;base64,${btoa(binary)}`, width, height }
  } catch {
    cachedLogo = null
  }

  return cachedLogo
}

/** Draw the logo at the given position, scaled to `height`. Returns the drawn width (0 if no logo). */
function drawLogo(doc, logo, x, y, height) {
  if (!logo) return 0
  const width = (logo.width / logo.height) * height
  doc.addImage(logo.dataUrl, 'PNG', x, y, width, height)
  return width
}

// Stamps a translucent diagonal "DEMO" across every page already in the
// document. Called last, right before doc.save(), so it sits on top of
// everything else. Uses GState for opacity — supported since jsPDF v2.
function stampDemoWatermark(doc) {
  const pageCount = doc.getNumberOfPages()
  for (let page = 1; page <= pageCount; page++) {
    doc.setPage(page)
    doc.saveGraphicsState()
    doc.setGState(new doc.GState({ opacity: 0.14 }))
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(80)
    doc.setTextColor(...COLOR_WINE)
    doc.text('DEMO', PAGE_WIDTH / 2, PAGE_HEIGHT / 2, {
      align: 'center',
      angle: 45,
    })
    doc.restoreGraphicsState()
  }
  doc.setTextColor(...COLOR_TEXT_DARK)
}

// Admin queries return `booking.clients.{name,phone,address}`, while the
// client-portal RPC returns flat `booking.client_*` fields — this normalizes
// either shape so PDF generators can run from both contexts.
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

function createWriter(doc, startY = MARGIN) {
  let y = startY

  function ensureSpace(height) {
    if (y + height > PAGE_HEIGHT - MARGIN) {
      doc.addPage()
      y = MARGIN
    }
  }

  return {
    title(text) {
      doc.setFont('helvetica', 'bold')
      doc.setFontSize(14)
      doc.text(text, PAGE_WIDTH / 2, y, { align: 'center' })
      y += 8
      doc.setFont('helvetica', 'normal')
      doc.setFontSize(9.5)
    },
    heading(text) {
      ensureSpace(9)
      y += 3
      doc.setFont('helvetica', 'bold')
      doc.setFontSize(10.5)
      doc.text(text, MARGIN, y)
      y += LINE_HEIGHT
      doc.setFont('helvetica', 'normal')
      doc.setFontSize(9.5)
    },
    paragraph(text) {
      doc.setFont('helvetica', 'normal')
      doc.setFontSize(9.5)
      const lines = doc.splitTextToSize(text, CONTENT_WIDTH)
      lines.forEach((line) => {
        ensureSpace(LINE_HEIGHT)
        doc.text(line, MARGIN, y)
        y += LINE_HEIGHT
      })
    },
    bullet(text) {
      doc.setFont('helvetica', 'normal')
      doc.setFontSize(9.5)
      const lines = doc.splitTextToSize(text, CONTENT_WIDTH - 5)
      lines.forEach((line, i) => {
        ensureSpace(LINE_HEIGHT)
        doc.text(i === 0 ? `•  ${line}` : `   ${line}`, MARGIN, y)
        y += LINE_HEIGHT
      })
    },
    field(label, value) {
      doc.setFont('helvetica', 'bold')
      doc.setFontSize(9.5)
      const labelWidth = doc.getTextWidth(label) + 1
      doc.setFont('helvetica', 'normal')
      const lines = doc.splitTextToSize(String(value ?? ''), CONTENT_WIDTH - labelWidth)
      lines.forEach((line, i) => {
        ensureSpace(LINE_HEIGHT)
        if (i === 0) {
          doc.setFont('helvetica', 'bold')
          doc.text(label, MARGIN, y)
          doc.setFont('helvetica', 'normal')
        }
        doc.text(line, MARGIN + labelWidth, y)
        y += LINE_HEIGHT
      })
    },
    // Up to a few label/value pairs on one line, each in an equal-width column.
    fieldRow(pairs) {
      ensureSpace(LINE_HEIGHT)
      const colWidth = CONTENT_WIDTH / pairs.length
      doc.setFontSize(9.5)
      pairs.forEach(([label, value], i) => {
        const x = MARGIN + i * colWidth
        doc.setFont('helvetica', 'bold')
        doc.text(label, x, y)
        doc.setFont('helvetica', 'normal')
        doc.text(String(value ?? '—'), x + doc.getTextWidth(label) + 1, y)
      })
      y += LINE_HEIGHT
    },
    // Full-width wine section header bar with cream/white text.
    band(text) {
      const BAND_HEIGHT = 7
      ensureSpace(BAND_HEIGHT + 4)
      doc.setFillColor(...COLOR_WINE)
      doc.rect(MARGIN, y, CONTENT_WIDTH, BAND_HEIGHT, 'F')
      doc.setFont('helvetica', 'bold')
      doc.setFontSize(10)
      doc.setTextColor(...COLOR_WARM_WHITE)
      doc.text(text, MARGIN + 3, y + BAND_HEIGHT - 2.2)
      y += BAND_HEIGHT + 4
      doc.setFont('helvetica', 'normal')
      doc.setFontSize(9.5)
      doc.setTextColor(...COLOR_TEXT_DARK)
    },
    // Bold, colored callout line (e.g. the lechon chopping fee note).
    note(text, color = COLOR_WINE) {
      doc.setFont('helvetica', 'bold')
      doc.setFontSize(9.5)
      doc.setTextColor(...color)
      const lines = doc.splitTextToSize(text, CONTENT_WIDTH)
      lines.forEach((line) => {
        ensureSpace(LINE_HEIGHT)
        doc.text(line, MARGIN, y)
        y += LINE_HEIGHT
      })
      doc.setFont('helvetica', 'normal')
      doc.setTextColor(...COLOR_TEXT_DARK)
    },
    spacer(amount = LINE_HEIGHT) {
      y += amount
    },
  }
}

export async function generateAcknowledgementReceiptPDF(booking, payment, { watermark = false, mode = 'download' } = {}) {
  const logo = await loadLogo()
  const doc = new jsPDF({ unit: 'mm', format: 'a4' })
  const client = getClientInfo(booking)
  const paidToDate = (Number(booking.total_amount) || 0) - (Number(booking.balance) || 0)
  const ccFee = Number(payment.credit_card_fee) || 0
  const amountReceived = Number(payment.amount) || 0
  const balance = Number(booking.balance) || 0

  // --- Header band ---------------------------------------------------
  const BAND_HEIGHT = 36
  doc.setFillColor(...COLOR_WINE)
  doc.rect(0, 0, PAGE_WIDTH, BAND_HEIGHT, 'F')

  let textX = MARGIN
  if (logo) {
    const logoHeight = 20
    textX += drawLogo(doc, logo, MARGIN, (BAND_HEIGHT - logoHeight) / 2, logoHeight) + 4
  }
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(13)
  doc.setTextColor(...COLOR_WARM_WHITE)
  doc.text(BUSINESS.name, textX, 16)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(8)
  doc.setTextColor(...COLOR_WINE_MUTED)
  doc.text(BUSINESS.address, textX, 21)
  doc.text(`Tel: ${BUSINESS.phone}`, textX, 25.5)

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(17)
  doc.setTextColor(...COLOR_GOLD)
  doc.text('ACKNOWLEDGEMENT RECEIPT', PAGE_WIDTH - MARGIN, 15, { align: 'right' })
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(9)
  doc.setTextColor(...COLOR_WARM_WHITE)
  doc.text(`AR No.  ${payment.ar_number ?? 'N/A'}`, PAGE_WIDTH - MARGIN, 23, { align: 'right' })
  doc.text(`Date  ${formatDateTime(payment.paid_at)}`, PAGE_WIDTH - MARGIN, 28, { align: 'right' })

  // --- Received From / Event Details boxes ---------------------------
  let y = BAND_HEIGHT + 12
  const boxHeight = 26
  const colWidth = (CONTENT_WIDTH - 8) / 2
  const rightX = MARGIN + colWidth + 8

  doc.setFillColor(...COLOR_CREAM)
  doc.roundedRect(MARGIN, y, colWidth, boxHeight, 2, 2, 'F')
  doc.roundedRect(rightX, y, colWidth, boxHeight, 2, 2, 'F')

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(8)
  doc.setTextColor(...COLOR_WINE)
  doc.text('RECEIVED FROM', MARGIN + 5, y + 7)
  doc.text('EVENT DETAILS', rightX + 5, y + 7)

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(10.5)
  doc.setTextColor(...COLOR_TEXT_DARK)
  doc.text(client.name ?? '', MARGIN + 5, y + 14)
  doc.text(booking.event_type ?? '', rightX + 5, y + 14)

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(8.5)
  doc.setTextColor(...COLOR_TEXT_MUTED)
  doc.text(`Contact: ${client.phone ?? 'N/A'}`, MARGIN + 5, y + 20.5)
  doc.text(`${formatDate(booking.event_date)}  •  Booking ${booking.booking_code}`, rightX + 5, y + 20.5)

  y += boxHeight + 10

  // --- Payment line items ---------------------------------------------
  let description = PAYMENT_TYPE_LABELS[payment.payment_type] ?? payment.payment_type
  if (payment.payment_method) description += `  —  ${payment.payment_method}`
  if (payment.reference_number) description += `\nRef. No. ${payment.reference_number}`

  const rows = [[description, formatPhp(amountReceived)]]
  if (ccFee > 0) {
    rows.push([`Credit Card Processing Fee (${CREDIT_CARD_FEE_RATE * 100}%)`, formatPhp(ccFee)])
  }

  autoTable(doc, {
    startY: y,
    margin: { left: MARGIN, right: MARGIN },
    head: [['Description', 'Amount']],
    body: rows,
    foot: [['Total Received Today', formatPhp(amountReceived + ccFee)]],
    theme: 'plain',
    styles: { font: 'helvetica', fontSize: 9.5, cellPadding: { top: 3.5, bottom: 3.5, left: 5, right: 5 } },
    headStyles: { fillColor: COLOR_WINE, textColor: COLOR_WARM_WHITE, fontStyle: 'bold' },
    bodyStyles: { lineColor: COLOR_GOLD, lineWidth: { bottom: 0.2 } },
    footStyles: { fillColor: COLOR_CREAM, textColor: COLOR_WINE, fontStyle: 'bold', fontSize: 11 },
    columnStyles: { 1: { halign: 'right', cellWidth: 45 } },
  })

  y = doc.lastAutoTable.finalY + 12

  // --- Summary -----------------------------------------------------
  const summaryWidth = 85
  const summaryX = PAGE_WIDTH - MARGIN - summaryWidth

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(9.5)
  ;[
    ['Total Contract Amount', formatPhp(booking.total_amount)],
    ['Total Paid to Date', formatPhp(paidToDate)],
  ].forEach(([label, value], i) => {
    const rowY = y + i * 6.5
    doc.setTextColor(...COLOR_TEXT_MUTED)
    doc.text(label, summaryX, rowY)
    doc.setFont('helvetica', 'bold')
    doc.setTextColor(...COLOR_TEXT_DARK)
    doc.text(value, PAGE_WIDTH - MARGIN, rowY, { align: 'right' })
    doc.setFont('helvetica', 'normal')
  })

  const ruleY = y + 2 * 6.5 - 3.5
  doc.setDrawColor(...COLOR_GOLD)
  doc.setLineWidth(0.3)
  doc.line(summaryX, ruleY, PAGE_WIDTH - MARGIN, ruleY)

  const balanceY = ruleY + 7
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(11.5)
  doc.setTextColor(...(balance > 0 ? COLOR_WINE : COLOR_SUCCESS))
  doc.text(balance > 0 ? 'Remaining Balance' : 'Fully Paid', summaryX, balanceY)
  doc.text(formatPhp(balance), PAGE_WIDTH - MARGIN, balanceY, { align: 'right' })

  y = balanceY + 16

  // --- Footer -----------------------------------------------------
  doc.setDrawColor(...COLOR_GOLD)
  doc.setLineWidth(0.3)
  doc.line(MARGIN, y, PAGE_WIDTH - MARGIN, y)
  y += 6

  doc.setFont('helvetica', 'italic')
  doc.setFontSize(8.5)
  doc.setTextColor(...COLOR_TEXT_MUTED)
  doc.text('This is an Acknowledgement Receipt only, not an Official Receipt.', MARGIN, y)
  y += 5

  doc.setFont('helvetica', 'normal')
  doc.text(`Received by ${BUSINESS.name}  •  ${BUSINESS.address}  •  Tel: ${BUSINESS.phone}`, MARGIN, y)
  y += 7

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(10)
  doc.setTextColor(...COLOR_WINE)
  doc.text('Thank you for your trust!', PAGE_WIDTH / 2, y, { align: 'center' })

  if (watermark) stampDemoWatermark(doc)

  const filename = `${watermark ? 'DEMO_' : ''}AR_${payment.ar_number || booking.booking_code}.pdf`
  if (mode === 'view') {
    // Caller is responsible for revoking this URL once done with it (e.g.
    // on a short timeout after window.open) — we can't revoke it here
    // without risking the new tab losing the PDF before it finishes loading.
    window.open(doc.output('bloburl'), '_blank', 'noopener,noreferrer')
    return
  }
  doc.save(filename)
}

export async function generateCOEPDF(staffMember, purpose) {
  const logo = await loadLogo()
  const doc = new jsPDF({ unit: 'mm', format: 'a4' })

  let textX = MARGIN
  if (logo) {
    const logoHeight = 18
    textX += drawLogo(doc, logo, MARGIN, MARGIN - 5, logoHeight) + 4
  }

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(12)
  doc.setTextColor(...COLOR_WINE)
  doc.text(BUSINESS.legalName, textX, MARGIN - 1)
  doc.setFontSize(9)
  doc.text(`(${BUSINESS.name})`, textX, MARGIN + 3)

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(8)
  doc.setTextColor(...COLOR_TEXT_MUTED)
  doc.text(BUSINESS.address, textX, MARGIN + 7)
  doc.text(`Tel: ${BUSINESS.phone}  |  ${BUSINESS.facebookUrl}`, textX, MARGIN + 11)

  // "HIGHLY CONFIDENTIAL" badge, top-right corner.
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(8.5)
  doc.setTextColor(...COLOR_WINE)
  const labelText = 'HIGHLY CONFIDENTIAL'
  const labelWidth = doc.getTextWidth(labelText) + 6
  doc.setDrawColor(...COLOR_WINE)
  doc.setLineWidth(0.4)
  doc.rect(PAGE_WIDTH - MARGIN - labelWidth, MARGIN - 6, labelWidth, 6)
  doc.text(labelText, PAGE_WIDTH - MARGIN - labelWidth / 2, MARGIN - 2, { align: 'center' })

  doc.setDrawColor(...COLOR_GOLD)
  doc.setLineWidth(0.5)
  doc.line(MARGIN, MARGIN + 15, PAGE_WIDTH - MARGIN, MARGIN + 15)
  doc.setTextColor(...COLOR_TEXT_DARK)

  const w = createWriter(doc, MARGIN + 24)

  w.title('CERTIFICATION')
  w.spacer(3)

  const position = STAFF_ROLE_LABELS[staffMember.role] ?? staffMember.role
  const startDate = staffMember.start_date ? formatDate(staffMember.start_date) : 'N/A'
  const employmentPeriod = staffMember.end_date
    ? `from ${startDate} to ${formatDate(staffMember.end_date)}`
    : `from ${startDate} to present`
  const issuedDate = formatDate(new Date().toISOString().slice(0, 10))

  w.paragraph('TO WHOM IT MAY CONCERN:')
  w.spacer(2)
  w.paragraph(
    `This is to certify that ${staffMember.name} is a bona fide staff member of ${BUSINESS.legalName}, ` +
      `operating as ${BUSINESS.name}, holding the position of ${position} ${employmentPeriod}.`
  )
  w.spacer(2)
  w.paragraph(
    `This certification is issued upon the request of ${staffMember.name} for ${purpose} purposes only, and ` +
      'is considered HIGHLY CONFIDENTIAL.'
  )
  w.spacer(2)
  w.paragraph(`Issued this ${issuedDate} at Santa Maria, Bulacan, Philippines.`)

  w.spacer(20)
  w.paragraph('_____________________________')
  w.paragraph('Van Joseph Estrella')
  w.paragraph('Owner')

  doc.save(`COE_${staffMember.name.replace(/\s+/g, '_')}.pdf`)
}

// The "Make Your Own Package" builder (src/pages/MakeYourOwnPackage.jsx)
// intentionally hides every per-item price in its UI — only the grand total
// is shown. This PDF carries that same rule through to the client's takeaway
// file: the only peso figure printed anywhere on the page is the grand total
// (Ceiling Treatment's price is the sole named exception).
//
// Returns { doc, filename } instead of saving directly — the caller
// (PackagePreviewModal) renders `doc.output('bloburl')` in an on-screen
// preview first, then calls `doc.save(filename)` only once the client
// clicks "Download PDF".
export async function buildCustomPackagePDF({
  eventTypeLabel,
  pageTitle,
  venueZoneLabel,
  transportLabel,
  catering,
  supplierItems,
  grandTotal,
}) {
  const logo = await loadLogo()
  const doc = new jsPDF({ unit: 'mm', format: 'a4' })

  // --- Header band ---------------------------------------------------
  const BAND_HEIGHT = 36
  doc.setFillColor(...COLOR_WINE)
  doc.rect(0, 0, PAGE_WIDTH, BAND_HEIGHT, 'F')

  let textX = MARGIN
  if (logo) {
    const logoHeight = 20
    textX += drawLogo(doc, logo, MARGIN, (BAND_HEIGHT - logoHeight) / 2, logoHeight) + 4
  }
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(13)
  doc.setTextColor(...COLOR_WARM_WHITE)
  doc.text(BUSINESS.name, textX, 16)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(8)
  doc.setTextColor(...COLOR_WINE_MUTED)
  doc.text(BUSINESS.address, textX, 21)
  doc.text(`Tel: ${BUSINESS.phone}`, textX, 25.5)

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(14)
  doc.setTextColor(...COLOR_GOLD)
  doc.text(`${eventTypeLabel || 'Wedding'} Package Summary`, PAGE_WIDTH - MARGIN, 15, { align: 'right' })
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(9)
  doc.setTextColor(...COLOR_WARM_WHITE)
  doc.text(pageTitle || 'Make Your Own Package', PAGE_WIDTH - MARGIN, 22, { align: 'right' })
  doc.text(formatDate(new Date().toISOString().slice(0, 10)), PAGE_WIDTH - MARGIN, 28, { align: 'right' })

  // --- Event Details box (event type, venue, transport) -----------------
  // No client name/event date collected at this step (client provides
  // those when they message to confirm) — just event type + venue + transport.
  let y = BAND_HEIGHT + 12
  const boxHeight = 30

  doc.setFillColor(...COLOR_CREAM)
  doc.roundedRect(MARGIN, y, CONTENT_WIDTH, boxHeight, 2, 2, 'F')

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(8)
  doc.setTextColor(...COLOR_WINE)
  doc.text('EVENT DETAILS', MARGIN + 5, y + 7)

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(11)
  doc.setTextColor(...COLOR_TEXT_DARK)
  doc.text(eventTypeLabel || '—', MARGIN + 5, y + 15)

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(8.5)
  doc.setTextColor(...COLOR_TEXT_MUTED)
  doc.text(venueZoneLabel || '—', MARGIN + 5, y + 20.5)
  doc.text(transportLabel || '', MARGIN + 5, y + 25.5)

  y += boxHeight + 10

  // --- Catering Package -------------------------------------------------
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(10.5)
  doc.setTextColor(...COLOR_WINE)
  doc.text('CATERING PACKAGE', MARGIN, y)
  y += 6

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(9.5)
  doc.setTextColor(...COLOR_TEXT_DARK)
  doc.text(
    catering ? `${catering.tier} Package — ${catering.pax} pax` : 'No catering package selected',
    MARGIN,
    y
  )
  y += 5

  if (catering) {
    const dishList = [...(catering.mainDishes || []), ...CATERING_BUNDLED_DISHES]
    doc.splitTextToSize(`Dishes: ${dishList.join(', ')}`, CONTENT_WIDTH).forEach((line) => {
      doc.text(line, MARGIN, y)
      y += 5
    })
  }
  if (catering?.beefSwap) {
    doc.text('•  Beef Dish Swap Included', MARGIN, y)
    y += 5
  }

  if (catering) {
    y += 2
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(8.5)
    doc.setTextColor(...COLOR_WINE)
    doc.text('Included With Every Tier:', MARGIN, y)
    y += 5
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(9)
    doc.setTextColor(...COLOR_TEXT_DARK)
    CATERING_INCLUSIONS.forEach((item) => {
      doc.splitTextToSize(`•  ${item}`, CONTENT_WIDTH).forEach((line) => {
        doc.text(line, MARGIN, y)
        y += 4.8
      })
    })
  }

  // --- Selected Add-Ons -------------------------------------------------
  y += 4
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(10.5)
  doc.setTextColor(...COLOR_WINE)
  doc.text('SELECTED ADD-ONS', MARGIN, y)
  y += 6

  if (!supplierItems || supplierItems.length === 0) {
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(9.5)
    doc.setTextColor(...COLOR_TEXT_DARK)
    doc.text('No add-ons selected.', MARGIN, y)
    y += 5
  } else {
    supplierItems.forEach((item) => {
      if (y > PAGE_HEIGHT - MARGIN - 60) {
        doc.addPage()
        y = MARGIN
      }
      // Labels and descriptions can carry a ₱ (from formatCurrency() in the
      // browser, or written directly into a supplier's description) — jsPDF's
      // standard font can't render that glyph and corrupts the whole line's
      // spacing, so swap it for the "PHP "-prefixed style used everywhere
      // else in this file.
      const pdfSafeLabel = item.label.replace(/₱/g, 'PHP ')
      doc.setFont('helvetica', 'bold')
      doc.setFontSize(9.5)
      doc.setTextColor(...COLOR_TEXT_DARK)
      doc.splitTextToSize(`•  ${pdfSafeLabel}`, CONTENT_WIDTH).forEach((line) => {
        doc.text(line, MARGIN, y)
        y += 5
      })
      if (item.description) {
        const pdfSafeDescription = item.description.replace(/₱/g, 'PHP ')
        doc.setFont('helvetica', 'normal')
        doc.setFontSize(8.5)
        doc.setTextColor(...COLOR_TEXT_MUTED)
        doc.splitTextToSize(pdfSafeDescription, CONTENT_WIDTH - 6).forEach((line) => {
          doc.text(line, MARGIN + 6, y)
          y += 4.5
        })
      }
      y += 1.5
    })
  }

  // --- Coordination fee row (no amount — always "Included") ------------
  y += 4
  doc.setDrawColor(...COLOR_GOLD)
  doc.setLineWidth(0.3)
  doc.line(MARGIN, y, PAGE_WIDTH - MARGIN, y)
  y += 7

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(10)
  doc.setTextColor(...COLOR_WINE)
  doc.text(COORDINATION_FEE_LABEL, MARGIN, y)
  doc.setTextColor(...COLOR_SUCCESS)
  doc.text('Included', PAGE_WIDTH - MARGIN, y, { align: 'right' })

  y += 12

  // --- Grand Total block (the only peso figure on the page) ------------
  const totalBlockHeight = 26
  if (y + totalBlockHeight > PAGE_HEIGHT - MARGIN - 30) {
    doc.addPage()
    y = MARGIN
  }
  doc.setFillColor(...COLOR_WINE)
  doc.roundedRect(MARGIN, y, CONTENT_WIDTH, totalBlockHeight, 3, 3, 'F')
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(13)
  doc.setTextColor(...COLOR_WARM_WHITE)
  doc.text('GRAND TOTAL', MARGIN + 8, y + totalBlockHeight / 2 + 1.5)
  doc.setFontSize(20)
  doc.setTextColor(...COLOR_GOLD)
  doc.text(formatPhp(grandTotal), PAGE_WIDTH - MARGIN - 8, y + totalBlockHeight / 2 + 2.5, { align: 'right' })

  y += totalBlockHeight + 12

  // --- Footer / confirmation CTA -----------------------------------------
  doc.setDrawColor(...COLOR_GOLD)
  doc.setLineWidth(0.3)
  doc.line(MARGIN, y, PAGE_WIDTH - MARGIN, y)
  y += 7

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(9.5)
  doc.setTextColor(...COLOR_WINE)
  doc
    .splitTextToSize(
      `To confirm this package, send this to us on Facebook Messenger (with your name and event date) ` +
        `or call/text: ${BUSINESS.phone}`,
      CONTENT_WIDTH
    )
    .forEach((line) => {
      doc.text(line, PAGE_WIDTH / 2, y, { align: 'center' })
      y += 5.5
    })

  y += 3
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(8)
  doc.setTextColor(...COLOR_TEXT_MUTED)
  doc.text(`${BUSINESS.name}  •  ${BUSINESS.facebookUrl}`, PAGE_WIDTH / 2, y, { align: 'center' })

  const today = new Date().toISOString().slice(0, 10)
  return { doc, filename: `EstrellaCatering_Package_Summary_${today}.pdf` }
}

// Unlike the hand-drawn PDFs above, BookingDocument.jsx / MenuListDocument.jsx
// are full HTML/CSS documents (contract terms, tables, checkboxes, the
// Statement of Account) — re-implementing that with jsPDF's primitive
// drawing calls would just be a second copy that drifts from the real one.
// Instead, rasterize each of its already-A4-sized `.pg` page divs (210mm x
// 297mm) with html2canvas and lay each one down as its own page — same look
// as the printed/on-screen version, as a real downloadable file.
// `containerEl` is expected to come from PdfCapturePortal, which has already
// waited for fonts/paint before calling back.
export async function generateBookingDocumentPDF(containerEl) {
  const pages = containerEl.querySelectorAll('.pg')
  if (pages.length === 0) {
    throw new Error('Nothing to export — the document has no pages.')
  }

  const doc = new jsPDF({ unit: 'mm', format: 'a4', compress: true })

  for (let i = 0; i < pages.length; i++) {
    const canvas = await html2canvas(pages[i], { scale: 2, backgroundColor: '#ffffff', useCORS: true })
    // JPEG at high quality, not PNG — PNG at this resolution produced a
    // ~60MB file for 6 pages (uncompressible raster text at 2x scale),
    // impractical to download/share on a phone. JPEG's text fringing is
    // negligible at quality 0.92 and 2x scale; the size drop is enormous.
    const imageData = canvas.toDataURL('image/jpeg', 0.92)
    if (i > 0) doc.addPage()
    doc.addImage(imageData, 'JPEG', 0, 0, 210, 297)
  }

  return doc
}
