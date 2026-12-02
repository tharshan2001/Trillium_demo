import { NavLink } from 'react-router'
import { useQuery } from '@tanstack/react-query'
import { Logo } from '@/components/common/layout'
import { useAuth } from '@/features/auth/AuthProvider'
import { api } from '@/lib/api-client'
import { cn } from '@/lib/utils'
import { NAV_GROUPS } from './nav'

export function Sidebar({ onNavigate }) {
  const { user, can } = useAuth()
  const { data: overdue } = useQuery({
    queryKey: ['tasks', 'overdue-count'],
    queryFn: () => api.get('/tasks', { scope: 'mine', when: 'overdue', per_page: 1 }),
    enabled: can('leads.view'),
  })
  const badges = { tasks: overdue?.meta?.total }

  return (
    <aside data-surface="dark" className="flex h-full w-64 flex-col bg-sidebar text-sidebar-foreground">
      <div className="px-4 pt-5 pb-5">
        <Logo inverted subtitle={user?.role === 'PLACEMENT_COORDINATOR' ? 'Placement Coordinator' : 'TVI Team'} />
      </div>
      <nav className="scrollbar-thin flex-1 overflow-y-auto px-3 pb-6" aria-label="Main">
        {NAV_GROUPS.map((group) => {
          const items = group.items.filter((item) => !item.permission || can(item.permission))
          if (!items.length) return null
          return (
            <div key={group.label} className="mb-5">
              <p className="mb-1 px-3 text-xs font-medium text-white/45">{group.label}</p>
              <ul className="space-y-0.5">
                {items.map(({ label, to, icon: Icon, badgeKey, soon }) => (
                  <li key={to}>
                    <NavLink
                      to={to}
                      onClick={onNavigate}
                      className={({ isActive }) =>
                        cn(
                          'group flex items-center gap-3 rounded-md px-3 py-1.5 text-[13px] font-medium transition-colors hover:bg-sidebar-accent hover:text-white',
                          soon ? 'text-white/50' : 'text-white/80',
                          isActive && 'bg-sidebar-primary text-white',
                        )
                      }
                    >
                      {({ isActive }) => (
                        <>
                          <Icon className={cn('size-4 shrink-0', isActive ? 'text-brand-500' : 'text-current')} aria-hidden />
                          <span className="flex-1 truncate">{label}</span>
                          {soon && <span className="text-[11px] text-white/35">Soon</span>}
                          {badgeKey && badges[badgeKey] > 0 && (
                            <span className="tabular rounded-md bg-brand-500 px-1.5 text-[11px] font-semibold text-white" aria-label={`${badges[badgeKey]} overdue`}>
                              {badges[badgeKey]}
                            </span>
                          )}
                        </>
                      )}
                    </NavLink>
                  </li>
                ))}
              </ul>
            </div>
          )
        })}
      </nav>
    </aside>
  )
}
