import { useState } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { CalendarDays, Users2, Wallet, UtensilsCrossed, Settings, LogOut } from 'lucide-react'
import { useAuth } from '../../hooks/useAuth'
import { BUSINESS } from '../../lib/constants'
import { cn } from '../../lib/utils'
import { isSeasonActive, SEASON_GREETINGS } from '../../config/season'
import Logo from '../ui/Logo'
import ErrorBoundary from '../ui/ErrorBoundary'
import Garland from '../season/Garland'
import NotificationBell from './NotificationBell'
import GlobalSearch from './GlobalSearch'
import BookingDetailModal from './booking-detail/BookingDetailModal'

// Reusing existing routes/pages under new, simpler top-level labels — see
// each item below for which page it actually points to. Every other link
// that used to live in this sidebar (Clients, Soft Reserves, Attendance,
// Payroll, Add-On Catalog, Chatbot Settings, Messenger Bot) still has a
// working route; they're just not in this nav list.
// Dashboard and Quotations removed from here per feedback (routes/pages
// still exist and still work — just not in this nav list anymore).
// /admin/bookings is the first stop after login now.
const NAV_ITEMS = [
  { to: '/admin/bookings', label: 'Bookings', icon: CalendarDays },
  { to: '/admin/settings/team', label: 'Team planning', icon: Users2 },
  { to: '/admin/accounting/income', label: 'Payments', icon: Wallet },
  { to: '/admin/settings/menu', label: 'Menus', icon: UtensilsCrossed },
  { to: '/admin/settings', label: 'Settings', icon: Settings },
]

export default function AdminLayout() {
  const { signOut } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [drawerBookingId, setDrawerBookingId] = useState(null)
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [drawerStartInEdit, setDrawerStartInEdit] = useState(false)
  const [bookingsRefreshKey, setBookingsRefreshKey] = useState(0)
  const seasonOn = isSeasonActive()

  const handleSignOut = async () => {
    await signOut()
    navigate('/admin/login')
  }

  const openBookingDrawer = (bookingId, { edit = false } = {}) => {
    setDrawerBookingId(bookingId)
    setDrawerStartInEdit(edit)
    setDrawerOpen(true)
  }

  const closeBookingDrawer = () => setDrawerOpen(false)

  const handleBookingDeleted = () => setBookingsRefreshKey((prev) => prev + 1)

  return (
    <div className="admin-shell min-h-screen flex flex-col min-[860px]:flex-row bg-admin-bg">
      <aside className="min-[860px]:fixed min-[860px]:inset-y-0 min-[860px]:left-0 min-[860px]:z-40 min-[860px]:w-64 min-[860px]:flex min-[860px]:flex-col bg-admin-surface text-admin-ink border-b min-[860px]:border-b-0 min-[860px]:border-r border-admin-line">
        <div className="h-7 shrink-0 bg-[#24513a] flex items-center justify-center" aria-hidden="true">
          <Garland />
        </div>

        <div className="hidden min-[860px]:flex border-b border-admin-line items-center gap-3 px-6 py-5">
          <Logo className="w-10 h-10 text-admin-primary shrink-0" />
          <div>
            <h1 className="font-admin-heading text-xl font-bold leading-tight">Savor and Style</h1>
            <p className="text-xs text-admin-muted mt-1">{BUSINESS.displayLocation}</p>
          </div>
        </div>

        <nav className="flex min-[860px]:flex-col gap-1 px-2 min-[860px]:px-3 py-2 min-[860px]:py-4 overflow-x-auto min-[860px]:overflow-x-visible min-[860px]:flex-1">
          {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                cn(
                  'flex items-center gap-2 min-[860px]:gap-3 px-3 min-h-11 rounded-admin-sm text-sm font-medium whitespace-nowrap transition-colors shrink-0',
                  isActive ? 'bg-admin-primary-soft text-admin-primary-ink' : 'text-admin-muted hover:bg-admin-primary-soft/60 hover:text-admin-primary-ink'
                )
              }
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="hidden min-[860px]:block px-3 py-3 border-t border-admin-line">
          <button
            onClick={handleSignOut}
            className="flex items-center gap-3 px-3 min-h-11 rounded-admin-sm text-sm font-medium text-admin-muted hover:bg-admin-primary-soft/60 hover:text-admin-primary-ink w-full transition-colors"
          >
            <LogOut className="w-4 h-4 shrink-0" />
            <span>Log Out</span>
          </button>
        </div>
      </aside>

      <div className="flex-1 flex flex-col min-w-0 min-[860px]:ml-64">
        <header className="bg-admin-surface border-b border-admin-line sticky top-0 z-20">
          <div className="flex items-center gap-3 px-4 min-[860px]:px-8 py-3">
            <div className="flex items-center gap-2 min-[860px]:hidden shrink-0">
              <Logo className="w-8 h-8 text-admin-primary shrink-0" />
            </div>
            <div className="flex-1 max-w-xs">
              <GlobalSearch onOpenBooking={openBookingDrawer} />
            </div>
            <div className="flex items-center gap-3 ml-auto">
              <NotificationBell onOpenBooking={openBookingDrawer} />
              <button
                onClick={handleSignOut}
                aria-label="Log out"
                className="min-[860px]:hidden inline-flex items-center justify-center w-11 h-11 text-admin-muted"
              >
                <LogOut className="w-5 h-5" />
              </button>
            </div>
          </div>
        </header>

        {seasonOn && (
          <div className="bg-admin-tentative-bg text-admin-tentative-ink text-sm text-center px-4 py-2">
            {SEASON_GREETINGS.adminBanner}
          </div>
        )}

        <main className="flex-1 p-4 min-[860px]:p-8 max-w-[1400px] w-full mx-auto">
          <ErrorBoundary key={location.pathname}>
            <Outlet context={{ openBookingDrawer, bookingsRefreshKey }} />
          </ErrorBoundary>
        </main>
      </div>

      <ErrorBoundary key={drawerBookingId}>
        <BookingDetailModal
          bookingId={drawerBookingId}
          open={drawerOpen}
          startInEditMode={drawerStartInEdit}
          onClose={closeBookingDrawer}
          onDeleted={handleBookingDeleted}
        />
      </ErrorBoundary>
    </div>
  )
}
