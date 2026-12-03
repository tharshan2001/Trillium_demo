import { LogOut } from 'lucide-react'
import { NavLink, useNavigate } from 'react-router'
import { useQuery } from '@tanstack/react-query'
import { Logo, UserAvatar } from '@/components/common/layout'
import { useAuth } from '@/features/auth/AuthProvider'
import { api } from '@/lib/api-client'
import { ROLE_LABELS } from '@/lib/constants'
import { cn } from '@/lib/utils'
import { hasOwnNav, navFor } from './nav'

export function Sidebar({ onNavigate }) {
  const { user, can, logout } = useAuth()
  const navigate = useNavigate()
  const items = navFor(user?.role).filter((item) => !item.permission || can(item.permission))
  const ownNav = hasOwnNav(user?.role)
  const { data: overdue } = useQuery({
    queryKey: ['tasks', 'overdue-count'],
    queryFn: () => api.get('/tasks', { scope: 'mine', when: 'overdue', per_page: 1 }),
    enabled: can('leads.view'),
  })
  const badges = { tasks: overdue?.meta?.total }

  return (
    <aside className="flex h-full w-60 flex-col bg-sidebar text-sidebar-foreground">
      <div className="px-4 pt-5 pb-4">
        <Logo inverted subtitle={ownNav ? ROLE_LABELS[user.role] : 'TVI Team'} />
      </div>
      <nav className="scrollbar-thin flex-1 space-y-0.5 overflow-y-auto px-3 pb-4" aria-label="Main">
        {items.map(({ label, to, icon: Icon, badgeKey }) => (
          <NavLink
            key={to}
            to={to}
            onClick={onNavigate}
            className={({ isActive }) =>
              cn(
                'flex items-center gap-3 rounded-lg px-3 py-2 text-[13px] font-medium text-white/90 transition-colors hover:bg-sidebar-accent hover:text-white',
                isActive && 'bg-sidebar-primary text-white shadow-sm ring-1 ring-white/10',
              )
            }
          >
            <Icon className="size-4 shrink-0" />
            <span className="flex-1 truncate">{label}</span>
            {badgeKey && badges[badgeKey] > 0 && (
              <span className="rounded-full bg-white px-1.5 text-[10px] font-bold text-brand-600">{badges[badgeKey]}</span>
            )}
          </NavLink>
        ))}
      </nav>
      {ownNav && (
        <div className="m-3 mt-0 flex items-center gap-2.5 rounded-lg bg-sidebar-accent px-2.5 py-2">
          <UserAvatar user={user} size="sm" />
          <div className="min-w-0 flex-1 leading-tight">
            <p className="truncate text-xs font-semibold">{user.name}</p>
            <p className="truncate text-[11px] text-white/75">{ROLE_LABELS[user.role]}</p>
          </div>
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
      )}
    </aside>
  )
}
