import { NavLink, Outlet, useOutletContext } from 'react-router-dom'
import { Table2, Kanban, Calendar as CalendarIcon, UtensilsCrossed } from 'lucide-react'
import { cn } from '../../../lib/utils'

const NAV_ITEMS = [
  { to: '/admin/bookings', label: 'Table', icon: Table2, end: true },
  { to: '/admin/bookings/pipeline', label: 'Pipeline', icon: Kanban },
  { to: '/admin/bookings/calendar', label: 'Calendar', icon: CalendarIcon },
  { to: '/admin/bookings/prep', label: 'Prep', icon: UtensilsCrossed },
]

// Relays AdminLayout's Outlet context (openBookingDrawer, bookingsRefreshKey)
// one level further down, since useOutletContext() only reaches the nearest
// ancestor Outlet — the tab pages below need the same single shared drawer
// every other admin page uses, not a route of their own.
export default function BookingsLayout() {
  const outletContext = useOutletContext()

  return (
    <div className="space-y-6">
      <nav className="flex gap-1 border-b border-gold/20 overflow-x-auto">
        {NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) =>
              cn(
                'flex items-center gap-2 px-4 py-2.5 text-sm font-medium border-b-2 -mb-px whitespace-nowrap transition-colors',
                isActive ? 'border-wine text-wine' : 'border-transparent text-text-muted hover:text-wine'
              )
            }
          >
            <Icon className="w-4 h-4" />
            {label}
          </NavLink>
        ))}
      </nav>

      <Outlet context={outletContext} />
    </div>
  )
}
