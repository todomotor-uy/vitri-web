/**
 * Kasat's list rules (routers/market.py, as vitri-api's internal/kasat ports
 * them) applied to the bundled snapshot, for when the API cannot answer.
 *
 * The snapshot is page 1 of the registered default sale list: 25 of 82 rows, no
 * rent. As in the API, `total` counts the rows that match among those present,
 * not the captured 82, so paging never leads to empty pages. No rows are made up.
 * It has no signal_z, so "signal" keeps the captured order.
 */
import snapshot from './fixtures/market_opportunities_snapshot.json'
import type { MarketList, MarketOpportunity, MarketView } from './types'

const ROWS = snapshot.items as MarketOpportunity[]

const LEVEL_RANK: Record<string, number> = { bajo: 1, medio: 2, alto: 3, excelente: 4 }
const rank = (r: MarketOpportunity) => (r.ai_level ? (LEVEL_RANK[r.ai_level] ?? 0) : 0)

/** The newest scan of an operation. */
function latestRows(operation: string): MarketOpportunity[] {
  const rows = ROWS.filter((r) => r.operation === operation)
  const latest = rows.reduce((max, r) => (r.snapshot_date > max ? r.snapshot_date : max), '')
  return rows.filter((r) => r.snapshot_date === latest)
}

/** A date range: each listing once, as on its newest day in the range. */
function rangeRows(operation: string, from: string, to: string): MarketOpportunity[] {
  const byUrl = new Map<string, MarketOpportunity>()
  for (const r of ROWS) {
    if (r.operation !== operation || (from && r.snapshot_date < from) || (to && r.snapshot_date > to)) continue
    const seen = byUrl.get(r.url)
    if (!seen || r.snapshot_date > seen.snapshot_date) byUrl.set(r.url, r)
  }
  return [...byUrl.values()]
}

const flag = (q: URLSearchParams, name: string) => q.get(name) === 'true'

function number(q: URLSearchParams, name: string): number | null {
  const v = q.get(name)
  if (v == null || v.trim() === '') return null
  const n = Number(v)
  return Number.isFinite(n) ? n : null
}

export function snapshotList(q: URLSearchParams, view: MarketView): MarketList {
  const admin = view === 'admin'
  const operation = q.get('operation') ?? 'sale'
  const page = Math.max(1, Math.trunc(number(q, 'page') ?? 1))
  const pageSize = Math.min(100, Math.max(1, Math.trunc(number(q, 'page_size') ?? 25)))
  // Date history is the admin's.
  const from = admin ? (q.get('date_from') ?? '') : ''
  const to = admin ? (q.get('date_to') ?? '') : ''
  const minDiscount = number(q, 'min_discount')
  const bedroomsMin = number(q, 'bedrooms_min')
  const minPrice = number(q, 'min_price')
  const maxPrice = number(q, 'max_price')
  const validatedOnly = flag(q, 'validated_only')
  const includeRejected = admin && flag(q, 'include_rejected')
  const propertyType = q.get('property_type')
  const condition = q.get('condition')
  const minLevel = LEVEL_RANK[q.get('min_level') ?? ''] ?? 0
  const departments = q.getAll('department')
  const localities = q.getAll('locality')

  const matched = (from || to ? rangeRows(operation, from, to) : latestRows(operation)).filter(
    (r) =>
      r.discount_pct > 0 &&
      r.predicted_price_usd > 0 &&
      // A minimum only narrows, and never hides a strong row.
      !(minDiscount != null && minDiscount > 0 && r.discount_pct < minDiscount && !r.strong) &&
      (!flag(q, 'strong_only') || r.strong) &&
      (!validatedOnly || r.ai_validated === true) &&
      (validatedOnly || includeRejected || r.ai_validated !== false) &&
      (!flag(q, 'garage_only') || r.has_garage) &&
      (!propertyType || r.property_type === propertyType) &&
      (departments.length === 0 || (r.department != null && departments.includes(r.department))) &&
      (localities.length === 0 || (r.zone != null && localities.includes(r.zone))) &&
      (bedroomsMin == null || (r.bedrooms != null && r.bedrooms >= bedroomsMin)) &&
      (minPrice == null || r.asking_price_usd >= minPrice) &&
      (maxPrice == null || r.asking_price_usd <= maxPrice) &&
      (!condition || r.ai_condition === condition) &&
      (!minLevel || rank(r) >= minLevel),
  )

  const order = q.get('order')
  if (order === 'discount') matched.sort((a, b) => b.discount_pct - a.discount_pct)
  if (order === 'level') matched.sort((a, b) => rank(b) - rank(a) || b.discount_pct - a.discount_pct)

  return {
    items: matched.slice((page - 1) * pageSize, page * pageSize),
    total: matched.length,
    page,
    page_size: pageSize,
  }
}

const distinct = (values: (string | null)[]) => [...new Set(values.filter((v): v is string => !!v))].sort()

export function snapshotDepartments(q: URLSearchParams): string[] {
  return distinct(latestRows(q.get('operation') ?? 'sale').map((r) => r.department))
}

export function snapshotLocalities(q: URLSearchParams): string[] {
  const departments = q.getAll('department')
  return distinct(
    latestRows(q.get('operation') ?? 'sale')
      .filter((r) => departments.length === 0 || (r.department != null && departments.includes(r.department)))
      .map((r) => r.zone),
  )
}
