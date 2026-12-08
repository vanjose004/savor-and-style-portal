import { useEffect, useState } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import {
  LayoutDashboard,
  CalendarDays,
  UtensilsCrossed,
  BarChart3,
  Settings,
  LogOut,
  Menu as MenuIcon,
  PiggyBank,
  ChevronsLeft,
  ChevronsRight,
} from 'lucide-react'
import { useAuth } from '../../hooks/useAuth'
import { BUSINESS } from '../../lib/constants'
import { cn } from '../../lib/utils'
import Logo from '../ui/Logo'
import ErrorBoundary from '../ui/ErrorBoundary'
import NotificationBell from './NotificationBell'
import GlobalSearch from './GlobalSearch'
import BookingDetailDrawer from './booking-detail/BookingDetailDrawer'

const SIDEBAR_COLLAPSED_KEY = 'admin:sidebar-collapsed'

// Grab/Shopee-style persistent bottom bar for mobile — a quick-access
// subset of NAV_SECTIONS, not a replacement for it. "More" reuses the
// existing slide-out sidebar (setMobileOpen) instead of a separate page,
// so the full nav list stays in one place.
const BOTTOM_NAV_ITEMS = [
  { to: '/admin/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/admin/bookings', label: 'Bookings', icon: CalendarDays },
  { to: '/admin/bookings/prep', label: 'Prep', icon: UtensilsCrossed },
]

// Trimmed to the pages used day-to-day. Clients, Soft Reserves, Attendance,
// Payroll, Add-On Catalog, Chatbot Settings, and Messenger Bot still have
// working routes — they're just no longer in the sidebar — so nothing here
// deletes data or breaks a direct link to those pages. Calendar and Event
// Menu & Prep are now tabs inside Bookings rather than separate nav items.
const NAV_SECTIONS = [
  {
    items: [
      { to: '/admin/dashboard', label: 'Dashboard', icon: LayoutDashboard },
      { to: '/admin/bookings', label: 'Bookings', icon: CalendarDays },
    ],
  },
  {
    heading: 'Finance',
    items: [
      { to: '/admin/accounting', label: 'Accounting', icon: PiggyBank },
      { to: '/admin/reports', label: 'Reports', icon: BarChart3 },
    ],
  },
  {
    heading: 'Setup',
    items: [{ to: '/admin/settings', label: 'Settings', icon: Settings }],
  },
]

export default function AdminLayout() {
  const { signOut } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [mobileOpen, setMobileOpen] = useState(false)
  const [collapsed, setCollapsed] = useState(() => {
    try {
      return localStorage.getItem(SIDEBAR_COLLAPSED_KEY) === '1'
    } catch {
      return false
    }
  })
  const [drawerBookingId, setDrawerBookingId] = useState(null)
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [bookingsRefreshKey, setBookingsRefreshKey] = useState(0)

  useEffect(() => {
    try {
      localStorage.setItem(SIDEBAR_COLLAPSED_KEY, collapsed ? '1' : '0')
    } catch {
      // localStorage unavailable (private browsing, etc.) — collapse state
      // just won't persist across reloads, which is harmless.
    }
  }, [collapsed])

  const handleSignOut = async () => {
    await signOut()
    navigate('/admin/login')
  }

  const openBookingDrawer = (bookingId) => {
    setDrawerBookingId(bookingId)
    setDrawerOpen(true)
  }

  const closeBookingDrawer = () => setDrawerOpen(false)

  const handleBookingDeleted = () => setBookingsRefreshKey((prev) => prev + 1)

  return (
    <div className="admin-shell min-h-screen flex bg-cream">
      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-40 bg-warm-white text-text-dark border-r border-gold/10 flex flex-col transform transition-all duration-200 lg:translate-x-0 lg:static',
          mobileOpen ? 'translate-x-0' : '-translate-x-full',
          collapsed ? 'w-64 lg:w-[72px]' : 'w-64'
        )}
      >
        <div className="h-[2px] shrink-0 bg-wine" aria-hidden="true" />

        <div
          className={cn(
            'border-b border-gold/10 flex items-center gap-3',
            collapsed ? 'px-3 py-5 lg:justify-center' : 'px-6 py-5'
          )}
        >
          <Logo className="w-10 h-10 text-wine shrink-0" />
          <div className={collapsed ? 'lg:hidden' : undefined}>
            <h1 className="font-heading text-xl font-bold leading-tight">Savor and Style</h1>
            <p className="text-xs text-text-muted mt-1">{BUSINESS.displayLocation}</p>
          </div>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          {NAV_SECTIONS.map((section, index) => (
            <div key={section.heading ?? index} className={index > 0 ? 'pt-3' : undefined}>
              {section.heading && (
                <p
                  className={cn(
                    'px-3 pb-1 text-[11px] font-semibold uppercase tracking-wide text-text-muted',
                    collapsed && 'lg:hidden'
                  )}
                >
                  {section.heading}
                </p>
              )}
              {section.items.map(({ to, label, icon: Icon }) => (
                <NavLink
                  key={to}
                  to={to}
                  onClick={() => setMobileOpen(false)}
                  title={collapsed ? label : undefined}
                  className={({ isActive }) =>
                    cn(
                      'flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors',
                      collapsed && 'lg:justify-center',
                      isActive
                        ? 'bg-wine/10 text-wine'
                        : 'text-text-muted hover:bg-wine/5 hover:text-wine'
                    )
                  }
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className={collapsed ? 'lg:hidden' : undefined}>{label}</span>
                </NavLink>
              ))}
            </div>
          ))}
        </nav>

        <div className="px-3 py-3 border-t border-gold/10 space-y-1">
          <button
            type="button"
            onClick={() => setCollapsed((prev) => !prev)}
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className={cn(
              'hidden lg:flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium text-text-muted hover:bg-wine/5 hover:text-wine w-full transition-colors',
              collapsed && 'justify-center'
            )}
          >
            {collapsed ? <ChevronsRight className="w-4 h-4 shrink-0" /> : <ChevronsLeft className="w-4 h-4 shrink-0" />}
            <span className={collapsed ? 'lg:hidden' : undefined}>Collapse</span>
          </button>
          <button
            onClick={handleSignOut}
            title={collapsed ? 'Log Out' : undefined}
            className={cn(
              'flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium text-text-muted hover:bg-wine/5 hover:text-wine w-full transition-colors',
              collapsed && 'lg:justify-center'
            )}
          >
            <LogOut className="w-4 h-4 shrink-0" />
            <span className={collapsed ? 'lg:hidden' : undefined}>Log Out</span>
          </button>
        </div>
      </aside>

      {mobileOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/40 lg:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}

      <div className="flex-1 flex flex-col min-w-0">
        <header className="bg-warm-white border-b border-gold/20 sticky top-0 z-20">
          <div className="flex items-center gap-3 px-4 lg:px-8 py-3">
            <div className="flex items-center gap-2 lg:hidden shrink-0">
              <Logo className="w-8 h-8 text-wine shrink-0" />
              <h1 className="font-heading text-lg font-bold text-wine">Savor and Style</h1>
            </div>
            <div className="hidden sm:block flex-1 max-w-xs">
              <GlobalSearch onOpenBooking={openBookingDrawer} />
            </div>
            <div className="flex items-center gap-3 ml-auto">
              <NotificationBell onOpenBooking={openBookingDrawer} />
              <button onClick={() => setMobileOpen(true)} aria-label="Open menu" className="lg:hidden">
                <MenuIcon className="w-6 h-6 text-wine" />
              </button>
            </div>
          </div>
          <div className="px-4 pb-3 sm:hidden">
            <GlobalSearch onOpenBooking={openBookingDrawer} />
          </div>
        </header>

        <main className="flex-1 p-4 pb-20 lg:p-8 lg:pb-8 max-w-[1400px] w-full mx-auto">
          <ErrorBoundary key={location.pathname}>
            <Outlet context={{ openBookingDrawer, bookingsRefreshKey }} />
          </ErrorBoundary>
        </main>
      </div>

      {!mobileOpen && (
        <nav className="fixed bottom-0 inset-x-0 z-30 lg:hidden bg-warm-white border-t border-gold/20 flex items-stretch pb-[env(safe-area-inset-bottom)]">
          {BOTTOM_NAV_ITEMS.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                cn(
                  'flex-1 flex flex-col items-center justify-center gap-0.5 py-2 text-[11px] font-medium transition-colors',
                  isActive ? 'text-wine' : 'text-text-muted'
                )
              }
            >
              <Icon className="w-5 h-5" />
              {label}
            </NavLink>
          ))}
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className="flex-1 flex flex-col items-center justify-center gap-0.5 py-2 text-[11px] font-medium text-text-muted transition-colors"
          >
            <MenuIcon className="w-5 h-5" />
            More
          </button>
        </nav>
      )}

      <ErrorBoundary key={drawerBookingId}>
        <BookingDetailDrawer
          bookingId={drawerBookingId}
          open={drawerOpen}
          onClose={closeBookingDrawer}
          onDeleted={handleBookingDeleted}
        />
      </ErrorBoundary>
    </div>
  )
}
