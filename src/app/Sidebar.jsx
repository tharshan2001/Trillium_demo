import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { ChevronLeft, ChevronRight, LogOut, Settings } from 'lucide-react'
import { Link, NavLink, useNavigate } from 'react-router'
import { Logo, UserAvatar } from '@/components/common/layout'
import { useAuth } from '@/features/auth/AuthProvider'
import { api } from '@/lib/api-client'
import { cn } from '@/lib/utils'
import { DemoTools } from './DemoTools'
import { NAV_TITLES, hasOwnNav, navFor } from './nav'
import { NotificationBell } from './NotificationBell'

const iconButton = 'text-white hover:bg-white/15 hover:text-white'

/** Footer of the role sidebars: notifications, settings, collapse and the signed-in user. */
function RoleFooter({ collapsed, onToggle }) {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  return (
    <div className="border-t border-white/15 p-3">
      <div className={cn('mb-2 flex items-center gap-1', collapsed && 'flex-col')}>
        <NotificationBell className={iconButton} />
        <Link to="/soon/settings" aria-label="Settings" className="flex size-8 items-center justify-center rounded-lg hover:bg-white/15">
          <Settings className="size-4.5" />
        </Link>
        {!collapsed && (
          <span className="text-foreground">
            <DemoTools />
          </span>
        )}
        <button
          type="button"
          onClick={onToggle}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          className={cn('flex size-8 items-center justify-center rounded-lg hover:bg-white/15', !collapsed && 'ml-auto')}
        >
          {collapsed ? <ChevronRight className="size-4" /> : <ChevronLeft className="size-4" />}
        </button>
      </div>
      <div className={cn('flex items-center gap-2.5 rounded-lg bg-sidebar-accent p-2', collapsed && 'flex-col p-1')}>
        <UserAvatar user={user} size="sm" />
        {!collapsed && (
          <div className="min-w-0 flex-1 leading-tight">
            <p className="truncate text-xs font-semibold">{user.name}</p>
            <p className="truncate text-[11px] text-white/75">{NAV_TITLES[user.role]}</p>
          </div>
        )}
        <button
          type="button"
          aria-label="Sign out"
          className="rounded-md p-1.5 hover:bg-white/15"
          onClick={async () => {
            await logout()
            navigate('/login', { replace: true })
          }}
        >
          <LogOut className="size-4" />
        </button>
      </div>
    </div>
  )
}

export function Sidebar({ onNavigate }) {
  const { user, can } = useAuth()
  const [collapsed, setCollapsed] = useState(false)
  const items = navFor(user?.role).filter((item) => !item.permission || can(item.permission))
  const ownNav = hasOwnNav(user?.role)
  const { data: overdue } = useQuery({
    queryKey: ['tasks', 'overdue-count'],
    queryFn: () => api.get('/tasks', { scope: 'mine', when: 'overdue', per_page: 1 }),
    enabled: !ownNav && can('leads.view'),
  })
  const { data: roleBadges } = useQuery({
    queryKey: ['nav-badges'],
    queryFn: () => api.get('/nav-badges'),
    enabled: user?.role === 'MANAGEMENT_OPERATOR',
  })
  const badges = { tasks: overdue?.meta?.total, ...roleBadges }

  return (
    <aside className={cn('flex h-full flex-col bg-sidebar text-sidebar-foreground', collapsed ? 'w-16' : 'w-60')}>
      <div className={cn('pt-5 pb-4', collapsed ? 'flex justify-center overflow-hidden px-3 [&>div>div:last-child]:hidden' : 'px-4')}>
        <Logo inverted subtitle={ownNav ? NAV_TITLES[user.role] : 'TVI Team'} />
      </div>
      <nav className="scrollbar-thin flex-1 space-y-0.5 overflow-y-auto px-3 pb-4" aria-label="Main">
        {items.map(({ label, to, icon: Icon, badgeKey }) => (
          <NavLink
            key={to}
            to={to}
            onClick={onNavigate}
            title={collapsed ? label : undefined}
            className={({ isActive }) =>
              cn(
                'flex items-center gap-3 rounded-lg px-3 py-2 text-[13px] font-medium text-white/90 transition-colors hover:bg-sidebar-accent hover:text-white',
                ownNav && 'py-2.5',
                isActive && 'bg-sidebar-primary text-white shadow-sm ring-1 ring-white/10',
                isActive && ownNav && 'shadow-[inset_4px_0_0_white]',
                collapsed && 'justify-center px-0',
              )
            }
          >
            <Icon className="size-4 shrink-0" />
            <span className={cn('flex-1 leading-tight', collapsed && 'sr-only')}>{label}</span>
            {!collapsed && badgeKey && badges[badgeKey] > 0 && (
              <span className="rounded-full bg-white px-1.5 text-[10px] font-bold text-brand-600">{badges[badgeKey]}</span>
            )}
          </NavLink>
        ))}
      </nav>
      {ownNav && <RoleFooter collapsed={collapsed} onToggle={() => setCollapsed((v) => !v)} />}
    </aside>
  )
}
