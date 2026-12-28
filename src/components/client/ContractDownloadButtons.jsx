import { useState } from 'react'
import { Download, Printer, Copy, AlertTriangle } from 'lucide-react'
import { useToast } from '../../hooks/useToast'
import { generateBookingDocumentPDF } from '../../lib/pdf'
import { isInAppBrowser, copyTextToClipboard } from '../../lib/inAppBrowser'
import BookingDocument from '../documents/BookingDocument'
import MenuListDocument from '../documents/MenuListDocument'
import PrintPortal from '../documents/PrintPortal'
import PdfCapturePortal from '../documents/PdfCapturePortal'

const PRIMARY_BTN =
  'inline-flex items-center justify-center gap-1.5 min-h-11 px-4 rounded-lg bg-client-maroon text-white text-sm font-medium hover:bg-client-maroon-deep transition-colors disabled:opacity-60 shrink-0'
const OUTLINE_BTN =
  'hidden md:inline-flex items-center justify-center gap-1.5 min-h-11 px-4 rounded-lg border border-client-maroon text-client-maroon text-sm font-medium hover:bg-client-maroon/5 transition-colors shrink-0'

// Shared by DocumentsCard.jsx (real bookings) and DemoDocumentsCard.jsx (the
// public demo) so the two button sets can't drift apart.
export default function ContractDownloadButtons({ booking, menuItems, payments, watermark = false }) {
  const { showToast } = useToast()
  const [preparing, setPreparing] = useState(false)
  const [capturing, setCapturing] = useState(false)
  const [preparingMenu, setPreparingMenu] = useState(false)
  const [capturingMenu, setCapturingMenu] = useState(false)
  const [showInAppNotice, setShowInAppNotice] = useState(false)
  const [linkCopied, setLinkCopied] = useState(false)
  const [showPrint, setShowPrint] = useState(false)
  const [showPrintMenu, setShowPrintMenu] = useState(false)

  const handleDownloadClick = () => {
    if (isInAppBrowser()) {
      setShowInAppNotice(true)
      return
    }
    setShowInAppNotice(false)
    setPreparing(true)
    setCapturing(true)
  }

  const handleDownloadMenuClick = () => {
    if (isInAppBrowser()) {
      setShowInAppNotice(true)
      return
    }
    setShowInAppNotice(false)
    setPreparingMenu(true)
    setCapturingMenu(true)
  }

  const sharePdf = async (doc, filename) => {
    let shared = false
    try {
      const blob = doc.output('blob')
      const file = new File([blob], filename, { type: 'application/pdf' })
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: filename })
        shared = true
      }
    } catch (shareErr) {
      if (shareErr?.name === 'AbortError') {
        shared = true // client cancelled the share sheet — not a failure
      }
    }

    if (!shared) doc.save(filename)
  }

  const handleCaptureReady = async (containerEl) => {
    try {
      const doc = await generateBookingDocumentPDF(containerEl)
      const filename = `${watermark ? 'DEMO_' : ''}${booking.booking_code || 'Booking'}_Contract.pdf`
      await sharePdf(doc, filename)
    } catch (err) {
      showToast(err?.message || 'Hindi na-prepare ang PDF. Subukan ulit.', 'error')
    } finally {
      setPreparing(false)
      setCapturing(false)
    }
  }

  const handleMenuCaptureReady = async (containerEl) => {
    try {
      const doc = await generateBookingDocumentPDF(containerEl)
      const filename = `${watermark ? 'DEMO_' : ''}${booking.booking_code || 'Booking'}_MenuList.pdf`
      await sharePdf(doc, filename)
    } catch (err) {
      showToast(err?.message || 'Hindi na-prepare ang PDF. Subukan ulit.', 'error')
    } finally {
      setPreparingMenu(false)
      setCapturingMenu(false)
    }
  }

  const handleCopyLink = async () => {
    const copied = await copyTextToClipboard(window.location.href)
    if (copied) {
      setLinkCopied(true)
      setTimeout(() => setLinkCopied(false), 2000)
    } else {
      showToast('Hindi na-copy ang link. I-tap at hawakan ang address bar para kopyahin.', 'error')
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-2">
        <button type="button" onClick={handleDownloadClick} disabled={preparing} className={PRIMARY_BTN}>
          <Download className="w-4 h-4" />
          {preparing ? 'Preparing…' : 'Download PDF'}
        </button>
        <button type="button" onClick={() => setShowPrint(true)} className={OUTLINE_BTN}>
          <Printer className="w-4 h-4" />
          Print
        </button>
      </div>

      <div className="flex items-center gap-2">
        <button type="button" onClick={handleDownloadMenuClick} disabled={preparingMenu} className={PRIMARY_BTN}>
          <Download className="w-4 h-4" />
          {preparingMenu ? 'Preparing…' : 'Download Menu List'}
        </button>
        <button type="button" onClick={() => setShowPrintMenu(true)} className={OUTLINE_BTN}>
          <Printer className="w-4 h-4" />
          Print
        </button>
      </div>

      {showInAppNotice && (
        <div className="flex flex-col gap-2 rounded-lg border border-client-maroon/30 bg-client-maroon/5 p-3 text-sm text-text-dark">
          <div className="flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 text-client-maroon shrink-0 mt-0.5" />
            <span>
              Hindi gumagana ang pag-download dito sa loob ng Messenger/Facebook. Buksan ang link na ito sa Chrome o
              Safari, o i-copy ang link sa ibaba.
            </span>
          </div>
          <button
            type="button"
            onClick={handleCopyLink}
            className="self-start inline-flex items-center justify-center gap-1.5 min-h-9 px-3 rounded-lg border border-client-maroon text-client-maroon text-xs font-medium hover:bg-client-maroon/10 transition-colors"
          >
            <Copy className="w-3.5 h-3.5" />
            {linkCopied ? 'Nakopya!' : 'Copy link'}
          </button>
        </div>
      )}

      {capturing && (
        <PdfCapturePortal onReady={handleCaptureReady}>
          <BookingDocument booking={booking} menuItems={menuItems} payments={payments} watermark={watermark} />
        </PdfCapturePortal>
      )}

      {showPrint && (
        <PrintPortal onDone={() => setShowPrint(false)}>
          <BookingDocument booking={booking} menuItems={menuItems} payments={payments} watermark={watermark} />
        </PrintPortal>
      )}

      {capturingMenu && (
        <PdfCapturePortal onReady={handleMenuCaptureReady}>
          <MenuListDocument menuItems={menuItems} watermark={watermark} />
        </PdfCapturePortal>
      )}

      {showPrintMenu && (
        <PrintPortal onDone={() => setShowPrintMenu(false)}>
          <MenuListDocument menuItems={menuItems} watermark={watermark} />
        </PrintPortal>
      )}
    </div>
  )
}
