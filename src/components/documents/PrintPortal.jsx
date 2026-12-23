import { useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'

// Resolves once every <img> under `root` has either loaded or errored out —
// `img.complete` is already true for anything the browser finished before
// this runs, so this only actually waits on images still in flight.
function waitForImages(root) {
  const images = Array.from(root.querySelectorAll('img'))
  return Promise.all(
    images.map((img) => {
      if (img.complete) return Promise.resolve()
      return new Promise((resolve) => {
        img.addEventListener('load', resolve, { once: true })
        img.addEventListener('error', resolve, { once: true })
      })
    })
  )
}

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
//
// The container stays rendered off-screen (not display:none) the whole time
// it's mounted, not just during the print media query — Chromium has a known
// quirk where <img> tags inside a subtree that was never laid out/painted on
// screen can fail to appear once that subtree is switched to visible only
// for printing. Keeping it permanently laid out (just moved off-screen)
// means the logo actually gets painted before window.print() runs.
export default function PrintPortal({ onDone, children }) {
  const rootRef = useRef(null)

  useEffect(() => {
    let cancelled = false

    const run = async () => {
      if (document.fonts?.ready) {
        await document.fonts.ready
      }
      if (rootRef.current) {
        await waitForImages(rootRef.current)
      }
      // One extra frame so the freshly-loaded content has actually painted
      // before the print dialog steals focus.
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
    <div className="sns-doc-print-root" ref={rootRef}>
      <style>{`
        .sns-doc-print-root { position: fixed; top: 0; left: -99999px; }
        @media print {
          body > #root { display: none !important; }
          .sns-doc-print-root { position: static; left: auto; }
        }
      `}</style>
      {children}
    </div>,
    document.body
  )
}
