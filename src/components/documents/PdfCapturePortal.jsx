import { useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'

// Sibling to PrintPortal.jsx, for the "Download PDF" flow instead of the
// "Print" one: mounts `children` off-screen (not display:none — html2canvas
// needs the element genuinely laid out) so it can be rasterized without
// ever being visible, and calls `onReady(containerEl)` once fonts/paint
// have settled. No window.print(), no afterprint listener — the caller is
// responsible for unmounting (e.g. by clearing whatever state renders this).
export default function PdfCapturePortal({ children, onReady }) {
  const containerRef = useRef(null)

  useEffect(() => {
    let cancelled = false

    const run = async () => {
      if (document.fonts?.ready) {
        await document.fonts.ready
      }
      await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))
      if (cancelled || !containerRef.current) return
      onReady(containerRef.current)
    }

    run()

    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return createPortal(
    <div ref={containerRef} style={{ position: 'fixed', top: 0, left: '-99999px', zIndex: -1 }}>
      {children}
    </div>,
    document.body
  )
}
