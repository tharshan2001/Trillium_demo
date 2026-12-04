import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { AlertTriangle, Bell, BellRing, CheckCheck, Info } from 'lucide-react'
import { useNavigate } from 'react-router'
import { Button } from '@/components/ui/button'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { ScrollArea } from '@/components/ui/scroll-area'
import { EmptyState } from '@/components/common/layout'
import { api } from '@/lib/api-client'
import { formatRelative } from '@/lib/format'
import { useApiMutation, useClock } from '@/lib/query'
import { cn } from '@/lib/utils'

const ICONS = { info: Info, warning: AlertTriangle, urgent: BellRing }

export function NotificationBell({ className }) {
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

  const openNotification = (n) => {
    if (!n.is_read) markOne.mutate(n.notification_id)
    setOpen(false)
    if (n.link) navigate(n.link)
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="icon" className={cn('relative', className)} aria-label={`Notifications${unread ? `, ${unread} unread` : ''}`}>
          <Bell className="size-5" />
          {unread > 0 && (
            <span className="absolute -top-0.5 -right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-brand-500 px-1 text-[10px] font-bold text-white ring-1 ring-white/60">
              {unread > 99 ? '99+' : unread}
            </span>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-96 p-0">
        <div className="flex items-center justify-between border-b px-4 py-3">
          <p className="text-sm font-semibold">Notifications</p>
          <Button variant="ghost" size="xs" disabled={!unread} onClick={() => markAll.mutate()}>
            <CheckCheck /> Mark all read
          </Button>
        </div>
        {data?.data?.length ? (
          <ScrollArea className="h-96">
            <ul className="divide-y">
              {data.data.map((n) => {
                const Icon = ICONS[n.type] ?? Info
                return (
                  <li key={n.notification_id}>
                    <button
                      type="button"
                      onClick={() => openNotification(n)}
                      className={cn('flex w-full gap-3 px-4 py-3 text-left hover:bg-muted/60', !n.is_read && 'bg-brand-50/60')}
                    >
                      <Icon className={cn('mt-0.5 size-4 shrink-0', n.type === 'info' ? 'text-muted-foreground' : 'text-brand-500')} />
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center justify-between gap-2">
                          <span className="truncate text-sm font-medium">{n.title}</span>
                          <span className="shrink-0 text-[11px] text-muted-foreground">{formatRelative(n.created_at, now)}</span>
                        </span>
                        <span className="line-clamp-2 text-xs text-muted-foreground">{n.body}</span>
                      </span>
                      {!n.is_read && <span className="mt-1.5 size-2 shrink-0 rounded-full bg-brand-500" />}
                    </button>
                  </li>
                )
              })}
            </ul>
          </ScrollArea>
        ) : (
          <EmptyState title="You're all caught up" description="New lead assignments, reminders and escalations appear here." />
        )}
      </PopoverContent>
    </Popover>
  )
}
