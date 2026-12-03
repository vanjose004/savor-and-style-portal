import { NavLink, Outlet } from 'react-router-dom'
import { Building2, UtensilsCrossed, Users } from 'lucide-react'
import { cn } from '../../../lib/utils'

const NAV_ITEMS = [
  { to: '/admin/settings', label: 'Negosyo', icon: Building2, end: true },
  { to: '/admin/settings/menu', label: 'Menu / Dishes', icon: UtensilsCrossed },
  { to: '/admin/settings/team', label: 'Team Accounts', icon: Users },
]

export default function SettingsLayout() {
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

      <Outlet />
    </div>
  )
}
