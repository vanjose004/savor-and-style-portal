import { cn } from '../../../lib/utils'
import BookingDetailContent from './BookingDetailContent'

// Slide-over panel from the right. The backdrop is translucent (not a dark
// full-screen scrim) so the bookings list stays visible on the left while
// the drawer is open. Full-screen on narrow viewports; a fixed
// 480-560px-ish panel on desktop. The header/tabs/footer are sticky inside
// BookingDetailContent itself (flex flex-col h-full) — this wrapper only
// owns the panel's position, size, and backdrop.
export default function BookingDetailDrawer({ bookingId, open, onClose, onDeleted }) {
  return (
    <>
      <div
        className={cn(
          'fixed inset-0 z-40 bg-black/10 transition-opacity duration-200',
          open ? 'opacity-100' : 'opacity-0 pointer-events-none'
        )}
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        className={cn(
          'fixed inset-y-0 right-0 z-50 w-full min-[860px]:w-[520px] max-w-full bg-cream shadow-2xl transform transition-transform duration-300 ease-out flex flex-col',
          open ? 'translate-x-0' : 'translate-x-full'
        )}
        role="dialog"
        aria-modal="true"
      >
        {bookingId && <BookingDetailContent bookingId={bookingId} variant="drawer" onClose={onClose} onDeleted={onDeleted} />}
      </div>
    </>
  )
}
