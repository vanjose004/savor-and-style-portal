import { useRef } from 'react'
import { cn } from '../../../lib/utils'
import { useScrollLock } from '../../../hooks/useScrollLock'
import BookingDetailContent from './BookingDetailContent'

// Centered modal (not a side drawer) — a dark backdrop, max-width ~920px and
// vertically centered on desktop, full-screen below 860px. Backdrop clicks
// are routed through BookingDetailContent's own requestClose (via the ref)
// so they get the same unsaved-changes check the header X / footer Close /
// Escape key already use — the dirty state only lives inside that component.
export default function BookingDetailModal({ bookingId, open, startInEditMode, onClose, onDeleted }) {
  const contentRef = useRef(null)
  useScrollLock(open)

  const handleBackdropClick = () => {
    if (contentRef.current) contentRef.current.requestClose()
    else onClose?.()
  }

  return (
    <div
      className={cn(
        'fixed inset-0 z-40 flex items-center justify-center min-[860px]:p-6 transition-opacity duration-200',
        open ? 'opacity-100' : 'opacity-0 pointer-events-none'
      )}
    >
      <div
        className="absolute inset-0 bg-black/40"
        onClick={handleBackdropClick}
        onTouchMove={(e) => e.preventDefault()}
        aria-hidden="true"
      />
      <div
        className="relative z-10 w-full h-[100dvh] min-[860px]:h-auto min-[860px]:max-h-[calc(100dvh-2rem)] min-[860px]:w-[920px] min-[860px]:max-w-[calc(100vw-3rem)] min-[860px]:rounded-2xl bg-cream shadow-2xl flex flex-col overflow-hidden"
        role="dialog"
        aria-modal="true"
      >
        {bookingId && (
          <BookingDetailContent
            ref={contentRef}
            bookingId={bookingId}
            variant="modal"
            startInEditMode={startInEditMode}
            onClose={onClose}
            onDeleted={onDeleted}
          />
        )}
      </div>
    </div>
  )
}
