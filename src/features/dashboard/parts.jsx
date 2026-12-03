import { useState } from 'react'
import { Link } from 'react-router'
import { cn } from '@/lib/utils'

const currency = new Intl.NumberFormat('en-CA', { style: 'currency', currency: 'CAD', maximumFractionDigits: 0 })
const compactCurrency = new Intl.NumberFormat('en-CA', { style: 'currency', currency: 'CAD', notation: 'compact', maximumFractionDigits: 1 })

export function formatValue(value, format) {
  if (value === null || value === undefined) return '—'
  if (format === 'currency') return currency.format(value)
  if (format === 'compact-currency') return compactCurrency.format(value)
  if (format === 'percent') return `${Number(value).toLocaleString('en-CA', { maximumFractionDigits: 1 })}%`
  return Number(value).toLocaleString('en-CA')
}

/** Summary card in the same style as the TVI Team dashboard cards. */
export function StatCard({ label, value, icon: Icon, to, tone, hint }) {
  const Comp = to ? Link : 'div'
  return (
    <Comp to={to} className={cn('rounded-xl border bg-card p-4 shadow-xs', to && 'transition hover:border-brand-200 hover:shadow-sm')}>
      <Icon className={cn('size-6', tone === 'red' ? 'text-red-600' : 'text-brand-500')} />
      <p className="mt-2 text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">{label}</p>
      <p className="text-3xl font-bold">{value}</p>
      {hint && <p className="mt-0.5 text-xs text-muted-foreground">{hint}</p>}
    </Comp>
  )
}

/** Plain table used by the role dashboards; columns are { key, label, className, render }. */
export function SimpleTable({ columns, rows, rowKey, empty = 'No records' }) {
  if (!rows.length) return <p className="py-8 text-center text-sm text-muted-foreground">{empty}</p>
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-[13px]">
        <thead>
          <tr className="border-b text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
            {columns.map((c) => (
              <th key={c.key} className={cn('px-3 py-2 font-semibold whitespace-nowrap', c.className)}>
                {c.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y">
          {rows.map((row) => (
            <tr key={row[rowKey]} className="hover:bg-muted/40">
              {columns.map((c) => (
                <td key={c.key} className={cn('px-3 py-2.5 align-middle', c.className)}>
                  {c.render ? c.render(row) : row[c.key]}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

/** Tiny single-series trend line for KPI tiles. */
export function Sparkline({ values, className }) {
  if (!values?.length) return null
  const w = 96
  const h = 28
  const min = Math.min(...values)
  const max = Math.max(...values)
  const span = max - min || 1
  const pts = values.map((v, i) => [(i / (values.length - 1)) * (w - 4) + 2, h - 3 - ((v - min) / span) * (h - 6)])
  const [lx, ly] = pts.at(-1)
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className={cn('h-7 w-24', className)} aria-hidden>
      <polyline points={pts.map((p) => p.join(',')).join(' ')} fill="none" stroke="var(--color-brand-500)" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
      <circle cx={lx} cy={ly} r="3" fill="var(--color-brand-500)" stroke="white" strokeWidth="1.5" />
    </svg>
  )
}

/** Horizontal funnel bars: one hue, value labels in ink, step-to-step conversion on hover. */
export function FunnelChart({ steps }) {
  const [hover, setHover] = useState(null)
  const max = Math.max(1, steps[0]?.count ?? 1)
  return (
    <ol className="grid gap-1.5" aria-label="Recruitment funnel">
      {steps.map((s, i) => {
        const prev = i > 0 ? steps[i - 1].count : null
        const rate = prev ? Math.round((s.count / prev) * 100) : null
        return (
          <li
            key={s.label}
            className={cn('grid grid-cols-[96px_1fr_88px] items-center gap-3 rounded-md px-1 py-0.5 text-[13px]', hover === i && 'bg-muted/60')}
            onMouseEnter={() => setHover(i)}
            onMouseLeave={() => setHover(null)}
          >
            <span className="truncate text-muted-foreground">{s.label}</span>
            <span className="h-5 rounded-r bg-muted/50">
              <span className="block h-full rounded-r bg-brand-500 transition-[width] duration-500" style={{ width: `${Math.max(1, (s.count / max) * 100)}%` }} />
            </span>
            <span className="text-right tabular-nums">
              <span className="font-semibold">{s.count}</span>
              {rate !== null && <span className={cn('ml-1.5 text-[11px] text-muted-foreground', hover !== i && 'max-sm:hidden')}>{rate}%</span>}
            </span>
          </li>
        )
      })}
    </ol>
  )
}

/** Monthly column chart with a dashed target line and a hover tooltip. */
export function ColumnTrendChart({ data, valueKey, targetKey, labelFor, format = 'currency' }) {
  const [hover, setHover] = useState(null)
  const w = 520
  const h = 200
  const pad = { top: 16, right: 64, bottom: 26, left: 52 }
  const values = data.map((d) => d[valueKey])
  const target = targetKey ? data[0][targetKey] : null
  const top = Math.max(...values, target ?? 0) * 1.12
  const y = (v) => pad.top + (1 - v / top) * (h - pad.top - pad.bottom)
  const band = (w - pad.left - pad.right) / data.length
  const barW = Math.min(36, band * 0.55)
  const ticks = [0, top / 2, top].map((t) => Math.round(t / 1000) * 1000)

  return (
    <div className="relative">
      <svg viewBox={`0 0 ${w} ${h}`} className="h-auto w-full" role="img" aria-label="Cash collected by month">
        {ticks.map((t) => (
          <g key={t}>
            <line x1={pad.left} x2={w - pad.right} y1={y(t)} y2={y(t)} stroke="var(--color-border)" strokeWidth="1" />
            <text x={pad.left - 6} y={y(t) + 4} textAnchor="end" className="fill-muted-foreground text-[10px]">
              {formatValue(t, 'compact-currency')}
            </text>
          </g>
        ))}
        {data.map((d, i) => {
          const x = pad.left + band * i + (band - barW) / 2
          const v = d[valueKey]
          return (
            <g key={i} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)}>
              <rect x={pad.left + band * i} y={pad.top} width={band} height={h - pad.top - pad.bottom} fill={hover === i ? 'var(--color-muted)' : 'transparent'} opacity="0.6" />
              <path
                d={`M${x},${y(0)} V${y(v) + 4} Q${x},${y(v)} ${x + 4},${y(v)} H${x + barW - 4} Q${x + barW},${y(v)} ${x + barW},${y(v) + 4} V${y(0)} Z`}
                fill="var(--color-brand-500)"
                opacity={hover === null || hover === i ? 1 : 0.55}
              />
              <text x={x + barW / 2} y={h - 8} textAnchor="middle" className="fill-muted-foreground text-[10px]">
                {labelFor(d)}
              </text>
            </g>
          )
        })}
        {target !== null && (
          <g pointerEvents="none">
            <line x1={pad.left} x2={w - pad.right} y1={y(target)} y2={y(target)} stroke="var(--color-foreground)" strokeWidth="1.5" strokeDasharray="5 4" />
            <text x={w - pad.right + 6} y={y(target) - 2} className="fill-foreground text-[10px] font-semibold">
              Target
            </text>
            <text x={w - pad.right + 6} y={y(target) + 10} className="fill-muted-foreground text-[10px]">
              {formatValue(target, 'compact-currency')}
            </text>
          </g>
        )}
      </svg>
      {hover !== null && (
        <div
          className="pointer-events-none absolute top-0 z-10 -translate-x-1/2 rounded-md border bg-popover px-2.5 py-1.5 text-xs shadow-md"
          style={{ left: `${((pad.left + band * hover + band / 2) / w) * 100}%` }}
        >
          <p className="font-semibold">{labelFor(data[hover], true)}</p>
          <p>Collected: {formatValue(data[hover][valueKey], format)}</p>
          {target !== null && <p className="text-muted-foreground">vs target: {formatValue(data[hover][valueKey] - target, format)}</p>}
        </div>
      )}
    </div>
  )
}
