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

/** Funnel chart: one hue, darkest at the top, with the count and step conversion beside each stage. */
export function FunnelChart({ steps }) {
  const [hover, setHover] = useState(null)
  const w = 520
  const row = 34
  const funnelW = 300
  const center = funnelW / 2
  const max = Math.max(1, steps[0]?.count ?? 1)
  const width = (step) => Math.max(26, (step.count / max) * funnelW)

  return (
    <svg viewBox={`0 0 ${w} ${steps.length * row}`} className="h-auto w-full" role="img" aria-label="Recruitment funnel">
      {steps.map((s, i) => {
        const top = width(s)
        const bottom = i < steps.length - 1 ? width(steps[i + 1]) : top
        const y = i * row
        const rate = i > 0 && steps[i - 1].count ? Math.round((s.count / steps[i - 1].count) * 100) : null
        return (
          <g key={s.label} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)}>
            <rect x="0" y={y} width={w} height={row} fill={hover === i ? 'var(--color-muted)' : 'transparent'} />
            <path
              d={`M${center - top / 2},${y + 1} H${center + top / 2} L${center + bottom / 2},${y + row - 1} H${center - bottom / 2} Z`}
              fill="var(--color-brand-500)"
              opacity={1 - (i / steps.length) * 0.5}
            />
            <text x={funnelW + 22} y={y + row / 2 + 4} className="fill-muted-foreground text-[12px]">
              {s.label}
            </text>
            <text x={w - 52} y={y + row / 2 + 4} textAnchor="end" className="fill-foreground text-[13px] font-semibold">
              {s.count}
            </text>
            <text x={w - 6} y={y + row / 2 + 4} textAnchor="end" className="fill-muted-foreground text-[11px]">
              {rate === null ? '' : `${rate}%`}
              {rate !== null && <title>Share of the previous stage</title>}
            </text>
          </g>
        )
      })}
    </svg>
  )
}

function gridTicks(max) {
  return [0, max / 2, max].map((t) => Math.round(t / 1000) * 1000)
}

function ChartGrid({ ticks, y, left, right }) {
  return ticks.map((t) => (
    <g key={t}>
      <line x1={left} x2={right} y1={y(t)} y2={y(t)} stroke="var(--color-border)" strokeWidth="1" />
      <text x={left - 6} y={y(t) + 4} textAnchor="end" className="fill-muted-foreground text-[11px]">
        {formatValue(t, 'compact-currency')}
      </text>
    </g>
  ))
}

/** Vertical bar chart with a value above each bar. */
export function VerticalBarChart({ data, labelKey, valueKey, label }) {
  const [hover, setHover] = useState(null)
  const w = 520
  const h = 238
  const pad = { top: 22, right: 8, bottom: 28, left: 52 }
  const top = Math.max(1, ...data.map((d) => d[valueKey])) * 1.08
  const y = (v) => pad.top + (1 - v / top) * (h - pad.top - pad.bottom)
  const band = (w - pad.left - pad.right) / data.length
  const barW = Math.min(48, band * 0.55)

  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="h-auto w-full" role="img" aria-label={label}>
      <ChartGrid ticks={gridTicks(top / 1.08)} y={y} left={pad.left} right={w - pad.right} />
      {data.map((d, i) => {
        const x = pad.left + band * i + (band - barW) / 2
        const v = d[valueKey]
        const r = Math.min(4, (y(0) - y(v)) / 2)
        return (
          <g key={d[labelKey]} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)}>
            <rect x={pad.left + band * i} y={pad.top} width={band} height={h - pad.top - pad.bottom} fill="transparent" />
            <path
              d={`M${x},${y(0)} V${y(v) + r} Q${x},${y(v)} ${x + r},${y(v)} H${x + barW - r} Q${x + barW},${y(v)} ${x + barW},${y(v) + r} V${y(0)} Z`}
              fill="var(--color-brand-500)"
              opacity={hover === null || hover === i ? 1 : 0.55}
            />
            <text x={x + barW / 2} y={y(v) - 6} textAnchor="middle" className="fill-foreground text-[11px] font-semibold">
              {formatValue(v, 'compact-currency')}
              <title>{`${d[labelKey]}: ${formatValue(v, 'currency')}`}</title>
            </text>
            <text x={x + barW / 2} y={h - 9} textAnchor="middle" className="fill-muted-foreground text-[11px]">
              {d[labelKey]}
            </text>
          </g>
        )
      })}
    </svg>
  )
}

/** Smooth path through the points that never overshoots between two values (monotone cubic). */
function smoothPath(points) {
  const slopes = points.slice(1).map((p, i) => (p[1] - points[i][1]) / (p[0] - points[i][0]))
  const tangents = points.map((_, i) => {
    if (i === 0) return slopes[0]
    if (i === points.length - 1) return slopes.at(-1)
    return slopes[i - 1] * slopes[i] <= 0 ? 0 : 2 / (1 / slopes[i - 1] + 1 / slopes[i])
  })
  return points.slice(1).reduce((path, [x, y], i) => {
    const [px, py] = points[i]
    const third = (x - px) / 3
    return `${path} C${px + third},${py + tangents[i] * third} ${x - third},${y - tangents[i + 1] * third} ${x},${y}`
  }, `M${points[0][0]},${points[0][1]}`)
}

/** Smooth line with a shaded area, a dashed target line and a hover tooltip. */
export function AreaTrendChart({ data, valueKey, targetKey, labelFor, label }) {
  const [hover, setHover] = useState(null)
  const w = 1000
  const h = 260
  const pad = { top: 20, right: 70, bottom: 28, left: 56 }
  const values = data.map((d) => d[valueKey])
  const target = targetKey ? data[0][targetKey] : null
  const top = Math.max(...values, target ?? 0) * 1.12
  const y = (v) => pad.top + (1 - v / top) * (h - pad.top - pad.bottom)
  const step = (w - pad.left - pad.right) / Math.max(1, data.length - 1)
  const x = (i) => pad.left + step * i
  const line = smoothPath(values.map((v, i) => [x(i), y(v)]))

  return (
    <div className="relative">
      <svg viewBox={`0 0 ${w} ${h}`} className="h-auto w-full" role="img" aria-label={label}>
        <defs>
          <linearGradient id="area-shade" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor="var(--color-brand-500)" stopOpacity="0.32" />
            <stop offset="100%" stopColor="var(--color-brand-500)" stopOpacity="0.03" />
          </linearGradient>
        </defs>
        <ChartGrid ticks={gridTicks(top)} y={y} left={pad.left} right={w - pad.right} />
        <path d={`${line} L${x(data.length - 1)},${y(0)} L${x(0)},${y(0)} Z`} fill="url(#area-shade)" />
        <path d={line} fill="none" stroke="var(--color-brand-500)" strokeWidth="2.5" strokeLinecap="round" />
        {target !== null && (
          <g pointerEvents="none">
            <line x1={pad.left} x2={w - pad.right} y1={y(target)} y2={y(target)} stroke="var(--color-foreground)" strokeWidth="1.2" strokeDasharray="5 4" />
            <text x={w - pad.right + 8} y={y(target) - 2} className="fill-foreground text-[11px] font-semibold">
              Target
            </text>
            <text x={w - pad.right + 8} y={y(target) + 11} className="fill-muted-foreground text-[11px]">
              {formatValue(target, 'compact-currency')}
            </text>
          </g>
        )}
        {hover !== null && <line x1={x(hover)} x2={x(hover)} y1={pad.top} y2={y(0)} stroke="var(--color-muted-foreground)" strokeWidth="1" />}
        {data.map((d, i) => (
          <g key={i} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)}>
            <rect x={x(i) - step / 2} y={pad.top} width={step} height={h - pad.top - pad.bottom} fill="transparent" />
            <circle cx={x(i)} cy={y(values[i])} r={hover === i ? 6 : 4} fill="var(--color-brand-500)" stroke="white" strokeWidth="2" />
            <text x={x(i)} y={h - 9} textAnchor="middle" className="fill-muted-foreground text-[11px]">
              {labelFor(d)}
            </text>
          </g>
        ))}
      </svg>
      {hover !== null && (
        <div
          className="pointer-events-none absolute top-0 z-10 rounded-md border bg-popover px-2.5 py-1.5 text-xs whitespace-nowrap shadow-md"
          style={{ left: `${(x(hover) / w) * 100}%`, transform: `translateX(-${(hover / Math.max(1, data.length - 1)) * 100}%)` }}
        >
          <p className="font-semibold">{labelFor(data[hover], true)}</p>
          <p>Collected: {formatValue(values[hover], 'currency')}</p>
          {target !== null && <p className="text-muted-foreground">vs target: {formatValue(values[hover] - target, 'currency')}</p>}
        </div>
      )}
    </div>
  )
}
