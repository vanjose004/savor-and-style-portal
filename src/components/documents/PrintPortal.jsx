import { useEffect } from 'react'
import { createPortal } from 'react-dom'

// Mounts `children` into a portal at document.body and drives the browser's
// own print dialog for it — this is what makes "what you see in the print
// preview" and "what you get as a PDF" the same output by construction,
// since both come from the same browser print pipeline instead of a
// separately-rendered jsPDF/canvas approximation.
//
// While mounted, every other page element is hidden from print by the
// `#root` rule below. That rule (and the one showing this portal's content)
// only ever exists in the DOM while this component is mounted, so it can
// never affect printing anywhere else in the app.
export default function PrintPortal({ onDone, children }) {
  useEffect(() => {
    let cancelled = false

    const run = async () => {
      if (document.fonts?.ready) {
        await document.fonts.ready
      }
      // One extra frame so the freshly-mounted content (images included)
      // has actually painted before the print dialog steals focus.
      await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))
      if (cancelled) return
      window.print()
    }

    const handleAfterPrint = () => onDone?.()
    window.addEventListener('afterprint', handleAfterPrint)
    run()

    return () => {
      cancelled = true
      window.removeEventListener('afterprint', handleAfterPrint)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return createPortal(
    <div className="sns-doc-print-root">
      <style>{`
        .sns-doc-print-root { display: none; }
        @media print {
          body > #root { display: none !important; }
          .sns-doc-print-root { display: block !important; }
        }
      `}</style>
      {children}
    </div>,
    document.body
  )
}
