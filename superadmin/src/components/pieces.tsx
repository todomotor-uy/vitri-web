'use client'

import { useState } from 'react'
import { AlertCircle, AlertTriangle } from 'lucide-react'
import { Button } from './ui/Button'
import { fmt, isoDay, shortDay } from '@/lib/format'
import type { DayPoint } from '@/lib/superadmin-api'

// ============================================
// Pieces
// ============================================

export function Tile({
  label,
  value,
  sub,
  tone,
}: {
  label: string
  value: number
  sub?: string
  tone?: 'warn'
}) {
  return (
    <div className="bg-surface border border-line rounded-[var(--radius-lg)] p-4 min-w-0">
      <p className="tm-eyebrow flex items-center gap-1">
        {tone === 'warn' && value > 0 && <AlertTriangle size={12} aria-hidden="true" className="text-danger-ink" />}
        {label}
      </p>
      <p className="font-display text-2xl font-bold text-ink mt-1">{fmt(value)}</p>
      {sub && <p className="text-xs text-muted mt-1">{sub}</p>}
    </div>
  )
}

export function Section({ title, children, aside }: { title: string; children: React.ReactNode; aside?: React.ReactNode }) {
  return (
    <section className="space-y-3">
      <div className="flex items-end justify-between gap-3 flex-wrap">
        <h2 className="font-display text-xl font-bold text-ink">{title}</h2>
        {aside}
      </div>
      {children}
    </section>
  )
}

export function ErrorNote({ message }: { message: string }) {
  return (
    <div className="flex items-start gap-2 p-4 rounded-[var(--radius-md)] bg-danger-soft text-danger-ink text-sm">
      <AlertCircle size={16} className="flex-shrink-0 mt-0.5" aria-hidden="true" />
      {message}
    </div>
  )
}

/** Sum a daily series into ISO weeks (Monday first), for long ranges. */
export function byWeek(series: DayPoint[]): DayPoint[] {
  const out: DayPoint[] = []
  for (const p of series) {
    const [y, m, d] = p.date.split('-').map(Number)
    const date = new Date(y, m - 1, d)
    const monday = new Date(date)
    monday.setDate(date.getDate() - ((date.getDay() + 6) % 7))
    const key = isoDay(monday)
    let w = out[out.length - 1]
    if (!w || w.date !== key) {
      w = { date: key, newUsers: 0, classifieds: 0, errors: 0, feedback: 0 }
      out.push(w)
    }
    w.newUsers += p.newUsers
    w.classifieds += p.classifieds
    w.errors += p.errors
    w.feedback += p.feedback
  }
  return out
}

/**
 * One series as thin bars. One chart per measure rather than one chart with
 * four: the counts live on very different scales, and a shared axis would
 * flatten all but the largest.
 */
export function BarChart({
  title,
  points,
  value,
  unit,
}: {
  title: string
  points: DayPoint[]
  value: (p: DayPoint) => number
  unit: 'día' | 'semana'
}) {
  const [hover, setHover] = useState<number | null>(null)
  const values = points.map(value)
  const max = Math.max(1, ...values)
  const total = values.reduce((a, b) => a + b, 0)
  const W = 320
  const H = 96
  const step = W / Math.max(1, points.length)
  const barW = Math.max(1, Math.min(18, step - 2))
  const h = hover != null ? points[hover] : null

  return (
    <figure className="bg-surface border border-line rounded-[var(--radius-lg)] p-4 min-w-0">
      <figcaption className="flex items-baseline justify-between gap-2">
        <span className="text-sm font-semibold text-ink">{title}</span>
        <span className="text-xs text-muted">
          {h ? `${unit === 'semana' ? 'Semana del ' : ''}${shortDay(h.date)}: ${fmt(value(h))}` : `Total ${fmt(total)}`}
        </span>
      </figcaption>
      <svg
        viewBox={`0 0 ${W} ${H + 1}`}
        // Stretch to the card's width: the bars are the only marks, so a
        // non-uniform scale costs nothing and leaves no empty margins.
        preserveAspectRatio="none"
        className="w-full h-24 mt-3 block"
        role="img"
        aria-label={`${title}: ${fmt(total)} en total, máximo ${fmt(max)} por ${unit}`}
        onMouseLeave={() => setHover(null)}
      >
        <line x1={0} x2={W} y1={H} y2={H} stroke="var(--border)" strokeWidth={1} />
        {points.map((p, i) => {
          const v = values[i]
          const bh = v === 0 ? 0 : Math.max(2, (v / max) * (H - 4))
          const x = i * step + (step - barW) / 2
          return (
            <g key={p.date} onMouseEnter={() => setHover(i)}>
              {/* Hit target: the full column, not just the bar. */}
              <rect x={i * step} y={0} width={step} height={H} fill="transparent" />
              {bh > 0 && (
                <path
                  d={roundedTop(x, H - bh, barW, bh, Math.min(3, barW / 2))}
                  fill="var(--accent)"
                  opacity={hover == null || hover === i ? 1 : 0.45}
                />
              )}
            </g>
          )
        })}
      </svg>
      <div className="flex justify-between text-[11px] text-muted mt-1 font-mono">
        <span>{points[0] ? shortDay(points[0].date) : ''}</span>
        <span>máx. {fmt(max)}</span>
        <span>{points.length ? shortDay(points[points.length - 1].date) : ''}</span>
      </div>
    </figure>
  )
}

function roundedTop(x: number, y: number, w: number, h: number, r: number): string {
  r = Math.min(r, h)
  return `M${x},${y + h} V${y + r} Q${x},${y} ${x + r},${y} H${x + w - r} Q${x + w},${y} ${x + w},${y + r} V${y + h} Z`
}


export function Surface({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return <div className={`bg-surface border border-line rounded-[var(--radius-lg)] ${className}`}>{children}</div>
}

export function PageHeader({ title, sub, aside }: { title: string; sub: string; aside?: React.ReactNode }) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-3">
      <div className="min-w-0">
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-ink" style={{ letterSpacing: '-0.03em' }}>
          {title}
        </h1>
        <p className="text-sm text-muted mt-1">{sub}</p>
      </div>
      {aside}
    </header>
  )
}

export function Empty({ children }: { children: React.ReactNode }) {
  return <p className="text-sm text-muted bg-surface border border-line rounded-[var(--radius-lg)] p-4">{children}</p>
}

export function Pager({ page, lastPage, busy, onPage }: { page: number; lastPage: number; busy: boolean; onPage: (p: number) => void }) {
  if (lastPage <= 1) return null
  return (
    <div className="flex items-center justify-end gap-2 text-sm">
      <Button size="sm" variant="secondary" disabled={page <= 1 || busy} onClick={() => onPage(page - 1)}>
        Anteriores
      </Button>
      <span className="text-muted">
        {page} / {lastPage}
      </span>
      <Button size="sm" variant="secondary" disabled={page >= lastPage || busy} onClick={() => onPage(page + 1)}>
        Siguientes
      </Button>
    </div>
  )
}
