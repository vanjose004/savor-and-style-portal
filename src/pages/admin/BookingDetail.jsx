import { useEffect } from 'react'
import { useParams, useOutletContext } from 'react-router-dom'
import BookingsList from './BookingsList'

// /admin/bookings/:id is kept as a real, linkable, refreshable URL, but now
// renders as the Bookings list with that booking's drawer auto-opened on
// top of it (per the redesign), instead of its own standalone page layout.
// openBookingDrawer comes straight from AdminLayout's Outlet context — this
// route is a direct sibling of BookingsLayout under AdminLayout, not nested
// inside it, so it gets that context directly rather than through a relay.
export default function BookingDetail() {
  const { id } = useParams()
  const { openBookingDrawer } = useOutletContext() ?? {}

  useEffect(() => {
    if (id) openBookingDrawer?.(id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id])

  return <BookingsList />
}
