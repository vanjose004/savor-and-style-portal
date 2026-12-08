import { Navigate, useParams } from 'react-router-dom'

// Old standalone edit page, kept only as a redirect so existing bookmarks
// and links still work — editing now happens inside the booking modal
// itself (/admin/bookings/:id?edit=1 opens it straight into edit mode).
export default function BookingEdit() {
  const { id } = useParams()
  return <Navigate to={`/admin/bookings/${id}?edit=1`} replace />
}
