import { AlertTriangle, ChevronLeft, ChevronRight, GraduationCap, Inbox } from 'lucide-react'
import { Link } from 'react-router'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { initials } from '@/lib/format'
import { cn } from '@/lib/utils'

/** Placeholder mark until the official Trillium logo file is supplied. */
export function Logo({ subtitle = 'TVI Team', className, inverted = false }) {
  return (
    <div className={cn('flex items-center gap-3', className)}>
      <div className={cn('flex size-10 shrink-0 items-center justify-center rounded-xl shadow-sm', inverted ? 'bg-white text-brand-600' : 'bg-brand-500 text-white')}>
        <GraduationCap className="size-6" strokeWidth={2.2} aria-hidden />
      </div>
      <div className="leading-tight">
        <div className={cn('text-[15px] font-semibold tracking-tight', inverted ? 'text-white' : 'text-foreground')}>Trillium VI</div>
        <div className={cn('text-xs', inverted ? 'text-white/80' : 'text-muted-foreground')}>{subtitle}</div>
      </div>
    </div>
  )
}

export function Breadcrumbs({ items, className }) {
  return (
    <nav aria-label="Breadcrumb" className={cn('flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground', className)}>
      {items.map((crumb, i) => (
        <span key={crumb.label} className="flex items-center gap-1.5">
          {i > 0 && <ChevronRight className="size-3" aria-hidden />}
          {crumb.to ? (
            <Link to={crumb.to} className="rounded-sm hover:text-foreground">
              {crumb.label}
            </Link>
          ) : (
            <span aria-current="page" className="font-medium text-foreground">
              {crumb.label}
            </span>
          )}
        </span>
      ))}
    </nav>
  )
}

export function PageHeader({ title, description, breadcrumbs, actions, meta, className }) {
  return (
    <div className={cn('mb-6 flex flex-wrap items-end justify-between gap-x-6 gap-y-3', className)}>
      <div className="min-w-0">
        {breadcrumbs && <Breadcrumbs items={breadcrumbs} className="mb-1.5" />}
        <h1 className="text-[22px] leading-tight font-semibold tracking-tight text-foreground">{title}</h1>
        {description && <p className="mt-1 text-sm text-muted-foreground">{description}</p>}
        {meta && <div className="mt-2">{meta}</div>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  )
}

/** Section container: plain title row, white surface, 1px border. */
export function SectionCard({ title, description, actions, children, className, bodyClassName, as: Tag = 'section' }) {
  return (
    <Tag className={cn('min-w-0 rounded-xl border bg-card', className)}>
      {(title || actions) && (
        <header className="flex min-h-12 items-center justify-between gap-3 px-4 pt-3">
          <div className="min-w-0">
            {title && <h2 className="truncate text-sm font-semibold text-foreground">{title}</h2>}
            {description && <p className="truncate text-xs text-muted-foreground">{description}</p>}
          </div>
          {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
        </header>
      )}
      <div className={cn('p-4', bodyClassName)}>{children}</div>
    </Tag>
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
        size === 'md' && 'size-8 text-xs',
        size === 'lg' && 'size-11 text-sm',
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
      <Icon className="size-6 text-ink-300" aria-hidden />
      <p className="text-sm font-medium">{title}</p>
      {description && <p className="max-w-sm text-sm text-muted-foreground">{description}</p>}
      {action}
    </div>
  )
}

/** Skeleton rows instead of a spinner in the middle of content. */
export function LoadingBlock({ rows = 4, className, label = 'Loading' }) {
  return (
    <div className={cn('grid gap-3 py-2', className)} role="status" aria-label={label}>
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex items-center gap-3">
          <Skeleton className="size-8 rounded-full" />
          <div className="grid flex-1 gap-1.5">
            <Skeleton className="h-3 w-2/5" />
            <Skeleton className="h-3 w-3/5" />
          </div>
        </div>
      ))}
    </div>
  )
}

export function ErrorBlock({ error, onRetry }) {
  return (
    <div className="flex flex-col items-center gap-2 py-10 text-center text-sm">
      <AlertTriangle className="size-5 text-brand-500" aria-hidden />
      <p className="font-medium">{error?.status === 403 ? 'You do not have access to this page.' : 'Something went wrong.'}</p>
      <p className="text-muted-foreground">{error?.message}</p>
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
      <span className="tabular">
        {from}–{to} of {meta.total} {label}
      </span>
      {meta.last_page > 1 && (
        <div className="flex items-center gap-1">
          <Button variant="ghost" size="icon-sm" disabled={meta.page <= 1} onClick={() => onPageChange(meta.page - 1)} aria-label="Previous page">
            <ChevronLeft />
          </Button>
          {pages.map((p) => (
            <Button
              key={p}
              size="icon-sm"
              variant="ghost"
              className={cn('tabular', p === meta.page && 'bg-brand-500 text-white hover:bg-brand-600 hover:text-white')}
              onClick={() => onPageChange(p)}
              aria-current={p === meta.page ? 'page' : undefined}
            >
              {p}
            </Button>
          ))}
          <Button variant="ghost" size="icon-sm" disabled={meta.page >= meta.last_page} onClick={() => onPageChange(meta.page + 1)} aria-label="Next page">
            <ChevronRight />
          </Button>
        </div>
      )}
    </div>
  )
}

export function DetailRow({ label, children }) {
  return (
    <div className="grid grid-cols-[120px_1fr] items-baseline gap-3 py-1.5 text-sm">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="min-w-0 break-words text-foreground">{children ?? '—'}</dd>
    </div>
  )
}

/** Underline tab bar; the active tab uses ink text and a red underline. */
export function TabBar({ items, value, onChange, className, label }) {
  return (
    <div role="tablist" aria-label={label} className={cn('flex gap-1 overflow-x-auto border-b scrollbar-thin', className)}>
      {items.map(({ key, label: text, count }) => {
        const active = key === value
        return (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(key)}
            className={cn(
              '-mb-px flex shrink-0 items-center gap-1.5 border-b-2 px-3 py-2 text-sm font-medium transition-colors',
              active ? 'border-brand-500 text-foreground' : 'border-transparent text-muted-foreground hover:text-foreground',
            )}
          >
            {text}
            {count !== undefined && <span className="tabular rounded-md bg-ink-50 px-1.5 text-xs text-ink-600">{count}</span>}
          </button>
        )
      })}
    </div>
  )
}
