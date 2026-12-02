import { AlertTriangle, ChevronLeft, ChevronRight, GraduationCap, Inbox, Loader2 } from 'lucide-react'
import { Link } from 'react-router'
import { Button } from '@/components/ui/button'
import { initials } from '@/lib/format'
import { cn } from '@/lib/utils'

export function Logo({ subtitle = 'TVI Team', className, inverted = false }) {
  return (
    <div className={cn('flex items-center gap-3', className)}>
      <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-white shadow-sm">
        <GraduationCap className="size-6 text-brand-600" strokeWidth={2.2} />
      </div>
      <div className="leading-tight">
        <div className={cn('text-[15px] font-bold', inverted ? 'text-white' : 'text-foreground')}>Trillium VI</div>
        <div className={cn('text-xs', inverted ? 'text-white/80' : 'text-muted-foreground')}>{subtitle}</div>
      </div>
    </div>
  )
}

export function PageHeader({ title, description, breadcrumbs, actions, icon: Icon, className }) {
  return (
    <div className={cn('mb-5 flex flex-wrap items-end justify-between gap-3', className)}>
      <div className="min-w-0">
        {breadcrumbs && (
          <nav className="mb-1 flex items-center gap-1.5 text-xs text-muted-foreground">
            {breadcrumbs.map((crumb, i) => (
              <span key={crumb.label} className="flex items-center gap-1.5">
                {i > 0 && <ChevronRight className="size-3" />}
                {crumb.to ? (
                  <Link to={crumb.to} className="hover:text-foreground">
                    {crumb.label}
                  </Link>
                ) : (
                  <span className="font-medium text-foreground">{crumb.label}</span>
                )}
              </span>
            ))}
          </nav>
        )}
        <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight text-foreground">
          {Icon && <Icon className="size-6 text-brand-500" />}
          {title}
        </h1>
        {description && <p className="mt-0.5 text-sm text-muted-foreground">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  )
}

/** White card with an icon + title header, matching the client mock sections. */
export function SectionCard({ title, icon: Icon, description, actions, children, className, bodyClassName }) {
  return (
    <section className={cn('min-w-0 rounded-xl border bg-card shadow-xs', className)}>
      {(title || actions) && (
        <header className="flex items-center justify-between gap-3 border-b px-4 py-3">
          <div className="flex min-w-0 items-center gap-2.5">
            {Icon && (
              <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-brand-50 text-brand-600">
                <Icon className="size-4" />
              </span>
            )}
            <div className="min-w-0">
              <h2 className="truncate text-sm font-semibold">{title}</h2>
              {description && <p className="truncate text-xs text-muted-foreground">{description}</p>}
            </div>
          </div>
          {actions}
        </header>
      )}
      <div className={cn('p-4', bodyClassName)}>{children}</div>
    </section>
  )
}

export function KpiCard({ label, value, icon: Icon, onClick, tone = 'brand', active = false }) {
  const Comp = onClick ? 'button' : 'div'
  return (
    <Comp
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      className={cn(
        'flex w-full items-center gap-3 rounded-xl border bg-card px-4 py-3 text-left shadow-xs transition',
        onClick && 'hover:border-brand-200 hover:bg-brand-50/40',
        active && 'border-brand-500 ring-1 ring-brand-500',
      )}
    >
      {Icon && (
        <span
          className={cn(
            'flex size-10 shrink-0 items-center justify-center rounded-full',
            tone === 'brand' && 'bg-brand-50 text-brand-500',
            tone === 'green' && 'bg-emerald-50 text-emerald-600',
            tone === 'gray' && 'bg-zinc-100 text-zinc-600',
          )}
        >
          <Icon className="size-5" />
        </span>
      )}
      <span className="min-w-0">
        <span className="block truncate text-xs font-medium text-muted-foreground">{label}</span>
        <span className="block text-2xl leading-tight font-bold">{value ?? '–'}</span>
      </span>
    </Comp>
  )
}

export function UserAvatar({ user, name, size = 'md', className }) {
  const label = user?.initials ?? initials(name ?? user?.name ?? '')
  return (
    <span
      title={user?.name ?? name}
      className={cn(
        'inline-flex shrink-0 items-center justify-center rounded-full bg-brand-500 font-semibold text-white',
        size === 'sm' && 'size-6 text-[10px]',
        size === 'md' && 'size-9 text-xs',
        size === 'lg' && 'size-12 text-base',
        className,
      )}
    >
      {label}
    </span>
  )
}

export function EmptyState({ title = 'Nothing here yet', description, icon: Icon = Inbox, action, className }) {
  return (
    <div className={cn('flex flex-col items-center justify-center gap-2 px-6 py-10 text-center', className)}>
      <span className="flex size-10 items-center justify-center rounded-full bg-muted text-muted-foreground">
        <Icon className="size-5" />
      </span>
      <p className="text-sm font-medium">{title}</p>
      {description && <p className="max-w-sm text-xs text-muted-foreground">{description}</p>}
      {action}
    </div>
  )
}

export function LoadingBlock({ label = 'Loading…', className }) {
  return (
    <div className={cn('flex items-center justify-center gap-2 py-10 text-sm text-muted-foreground', className)}>
      <Loader2 className="size-4 animate-spin" /> {label}
    </div>
  )
}

export function ErrorBlock({ error, onRetry }) {
  return (
    <div className="flex flex-col items-center gap-2 py-10 text-center text-sm">
      <AlertTriangle className="size-5 text-brand-500" />
      <p className="font-medium">{error?.status === 403 ? 'You do not have access to this page.' : 'Something went wrong.'}</p>
      <p className="text-xs text-muted-foreground">{error?.message}</p>
      {onRetry && error?.status !== 403 && (
        <Button variant="outline" size="sm" onClick={onRetry}>
          Try again
        </Button>
      )}
    </div>
  )
}

export function Pager({ meta, onPageChange, label = 'items' }) {
  if (!meta) return null
  const from = meta.total === 0 ? 0 : (meta.page - 1) * meta.per_page + 1
  const to = Math.min(meta.page * meta.per_page, meta.total)
  const pages = []
  for (let p = Math.max(1, meta.page - 2); p <= Math.min(meta.last_page, meta.page + 2); p++) pages.push(p)
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 px-1 pt-3 text-xs text-muted-foreground">
      <span>
        Showing {from} – {to} of {meta.total} {label}
      </span>
      <div className="flex items-center gap-1">
        <Button variant="outline" size="icon-sm" disabled={meta.page <= 1} onClick={() => onPageChange(meta.page - 1)} aria-label="Previous page">
          <ChevronLeft />
        </Button>
        {pages.map((p) => (
          <Button
            key={p}
            size="icon-sm"
            variant={p === meta.page ? 'default' : 'ghost'}
            onClick={() => onPageChange(p)}
            aria-current={p === meta.page ? 'page' : undefined}
          >
            {p}
          </Button>
        ))}
        <Button variant="outline" size="icon-sm" disabled={meta.page >= meta.last_page} onClick={() => onPageChange(meta.page + 1)} aria-label="Next page">
          <ChevronRight />
        </Button>
      </div>
    </div>
  )
}

export function DetailRow({ label, children }) {
  return (
    <div className="grid grid-cols-[minmax(110px,40%)_1fr] items-start gap-3 py-1.5 text-sm">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="min-w-0 font-medium break-words">{children ?? '—'}</dd>
    </div>
  )
}
