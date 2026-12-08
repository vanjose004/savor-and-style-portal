import { useEffect } from 'react'
import { useParams, useSearchParams, useOutletContext } from 'react-router-dom'
import BookingsList from './BookingsList'

// /admin/bookings/:id is kept as a real, linkable, refreshable URL, but now
// renders as the Bookings list with that booking's modal auto-opened on top
// of it, instead of its own standalone page layout. A `?edit=1` query param
// (used by the old /admin/bookings/:id/edit redirect) opens it straight into
// edit mode. openBookingDrawer comes straight from AdminLayout's Outlet
// context — this route is a direct sibling of BookingsLayout under
// AdminLayout, not nested inside it, so it gets that context directly
// rather than through a relay.
export default function BookingDetail() {
  const { id } = useParams()
  const [searchParams] = useSearchParams()
  const { openBookingDrawer } = useOutletContext() ?? {}
  const startInEditMode = searchParams.get('edit') === '1'

  useEffect(() => {
    if (id) openBookingDrawer?.(id, { edit: startInEditMode })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, startInEditMode])

  return <BookingsList />
}
