import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { AlertTriangle, Bell, CheckCheck, Siren } from 'lucide-react'
import { useNavigate } from 'react-router'
import { Button } from '@/components/ui/button'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { EmptyState } from '@/components/common/layout'
import { api } from '@/lib/api-client'
import { formatRelative, isSameTorontoDay } from '@/lib/format'
import { useApiMutation, useClock } from '@/lib/query'
import { cn } from '@/lib/utils'

const TYPES = {
  info: { icon: Bell, className: 'text-ink-400', label: 'Update' },
  warning: { icon: AlertTriangle, className: 'text-amber-600', label: 'Needs attention' },
  urgent: { icon: Siren, className: 'text-brand-500', label: 'Urgent' },
}

export function NotificationBell() {
  const [open, setOpen] = useState(false)
  const navigate = useNavigate()
  const { now } = useClock()
  const { data } = useQuery({
    queryKey: ['notifications'],
    queryFn: () => api.get('/notifications'),
    refetchInterval: 30_000,
  })
  const markAll = useApiMutation(() => api.post('/notifications/read-all'))
  const markOne = useApiMutation((id) => api.post(`/notifications/${id}/read`))
  const unread = data?.unread_count ?? 0
  const items = data?.data ?? []
  const groups = [
    { label: 'Today', items: items.filter((n) => isSameTorontoDay(n.created_at, now)) },
    { label: 'Earlier', items: items.filter((n) => !isSameTorontoDay(n.created_at, now)) },
  ].filter((g) => g.items.length)

  const openNotification = (n) => {
    if (!n.is_read) markOne.mutate(n.notification_id)
    setOpen(false)
    if (n.link) navigate(n.link)
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="icon" className="relative" aria-label={`Notifications${unread ? `, ${unread} unread` : ''}`}>
          <Bell className="size-5" />
          {unread > 0 && (
            <span className="tabular absolute -top-0.5 -right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-brand-500 px-1 text-[10px] font-semibold text-white">
              {unread > 99 ? '99+' : unread}
            </span>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-96 gap-0 p-0">
        <div className="flex items-center justify-between border-b px-4 py-3">
          <p className="text-sm font-semibold">Notifications</p>
          <Button variant="ghost" size="xs" disabled={!unread} onClick={() => markAll.mutate()}>
            <CheckCheck /> Mark all read
          </Button>
        </div>
        {groups.length ? (
          <div className="scrollbar-thin max-h-[min(28rem,70vh)] overflow-y-auto">
            {groups.map((group) => (
              <section key={group.label}>
                <h3 className="sticky top-0 bg-white/95 px-4 pt-3 pb-1 text-xs font-medium text-muted-foreground">{group.label}</h3>
                <ul>
                  {group.items.map((n) => {
                    const type = TYPES[n.type] ?? TYPES.info
                    const Icon = type.icon
                    return (
                      <li key={n.notification_id}>
                        <button type="button" onClick={() => openNotification(n)} className="flex w-full gap-3 px-4 py-2.5 text-left hover:bg-muted/60">
                          <Icon className={cn('mt-0.5 size-4 shrink-0', type.className)} aria-label={type.label} />
                          <span className="min-w-0 flex-1">
                            <span className="flex items-center justify-between gap-2">
                              <span className={cn('truncate text-sm', n.is_read ? 'text-muted-foreground' : 'font-medium text-foreground')}>{n.title}</span>
                              <span className="shrink-0 text-xs text-muted-foreground">{formatRelative(n.created_at, now)}</span>
                            </span>
                            <span className="line-clamp-2 text-xs text-muted-foreground">{n.body}</span>
                          </span>
                          {!n.is_read && <span className="mt-1.5 size-2 shrink-0 rounded-full bg-brand-500" aria-label="Unread" />}
                        </button>
                      </li>
                    )
                  })}
                </ul>
              </section>
            ))}
          </div>
        ) : (
          <EmptyState title="You're all caught up" description="Lead assignments, reminders and escalations appear here." />
        )}
      </PopoverContent>
    </Popover>
  )
}
