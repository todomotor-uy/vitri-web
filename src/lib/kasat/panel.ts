/** The admin/VIP panel's filters and texts, ported from Kasat's pages/Oportunidades.tsx. */
import { money, propTypeLabel } from './format'
import type { MarketScope } from './types'

export const PANEL_PAGE_SIZE = 25
export const REGISTERED_PAGE_SIZE = 24

export interface Filters {
  min_discount: string
  strong_only: boolean
  garage_only: boolean
  validated_only: boolean
  include_rejected: boolean
  date_from: string
  date_to: string
  type: string
  department: string[]
  locality: string[]
  bedrooms_min: string
  condition: string
  min_level: string
  order: string
  period: string
  min_price: string
  max_price: string
}

// No minimum discount and no type: `strong_only` is the cut, a signal rule and
// not a fixed percentage.
export const DEFAULT_FILTERS: Filters = {
  min_discount: '',
  strong_only: true,
  garage_only: false,
  validated_only: false,
  include_rejected: false,
  date_from: '',
  date_to: '',
  type: '',
  department: [],
  locality: [],
  bedrooms_min: '',
  condition: '',
  min_level: '',
  order: 'signal',
  period: 'latest',
  min_price: '',
  max_price: '',
}

export const PERIOD_OPTIONS = [
  { value: 'latest', label: 'Último scan' },
  { value: '7', label: 'Últimos 7 días' },
  { value: '30', label: 'Últimos 30 días' },
  { value: 'custom', label: 'Personalizado' },
]

export const MIN_LEVEL_OPTIONS = [
  { value: 'excelente', label: 'Solo excelentes' },
  { value: 'alto', label: 'Alto o más' },
  { value: 'medio', label: 'Medio o más' },
]

export const ORDER_OPTIONS = [
  { value: 'signal', label: 'Señal más confiable' },
  { value: 'discount', label: 'Mayor descuento' },
  { value: 'level', label: 'Nivel de oportunidad' },
]

function isoDaysAgo(days: number): string {
  const d = new Date()
  d.setDate(d.getDate() - days)
  return d.toLocaleDateString('sv-SE') // YYYY-MM-DD, local time
}

function periodRange(f: Filters): [string, string] {
  if (f.period === 'custom') return [f.date_from, f.date_to]
  if (f.period === '7' || f.period === '30') return [isoDaysAgo(Number(f.period)), '']
  return ['', '']
}

/** The query of GET /market/opportunities for what the panel shows. */
export function listQuery(f: Filters, operation: 'sale' | 'rent', page: number): URLSearchParams {
  const qs = new URLSearchParams({ operation, page: String(page), page_size: String(PANEL_PAGE_SIZE) })
  // Empty means no discount filter; '0' is never sent.
  if (f.min_discount.trim() !== '') qs.set('min_discount', f.min_discount.trim())
  if (f.strong_only) qs.set('strong_only', 'true')
  if (f.garage_only) qs.set('garage_only', 'true')
  if (f.validated_only) qs.set('validated_only', 'true')
  else if (f.include_rejected) qs.set('include_rejected', 'true')
  const [from, to] = periodRange(f)
  if (from) qs.set('date_from', from)
  if (to) qs.set('date_to', to)
  if (f.type) qs.set('property_type', propTypeLabel(f.type))
  f.department.forEach((d) => qs.append('department', d))
  f.locality.forEach((l) => qs.append('locality', l))
  if (f.bedrooms_min) qs.set('bedrooms_min', f.bedrooms_min)
  if (f.condition) qs.set('condition', f.condition)
  if (f.min_level) qs.set('min_level', f.min_level)
  if (f.order !== DEFAULT_FILTERS.order) qs.set('order', f.order)
  if (f.min_price) qs.set('min_price', f.min_price)
  if (f.max_price) qs.set('max_price', f.max_price)
  return qs
}

/**
 * Messages per field; empty means valid. `<input type="number">` does not stop
 * an out-of-range value, so an invalid query is never sent.
 */
export function validateFilters(f: Filters): Partial<Record<keyof Filters, string>> {
  const e: Partial<Record<keyof Filters, string>> = {}
  const num = (v: string) => (v.trim() === '' ? null : Number(v))

  const desc = num(f.min_discount)
  if (desc !== null && (Number.isNaN(desc) || desc <= 0 || desc > 100)) {
    e.min_discount = 'Tiene que ser un número mayor que 0 y de hasta 100.'
  }
  const bedrooms = num(f.bedrooms_min)
  if (bedrooms !== null && (Number.isNaN(bedrooms) || bedrooms < 0)) e.bedrooms_min = 'No puede ser negativo.'
  const min = num(f.min_price)
  const max = num(f.max_price)
  if (min !== null && (Number.isNaN(min) || min < 0)) e.min_price = 'No puede ser negativo.'
  if (max !== null && (Number.isNaN(max) || max < 0)) e.max_price = 'No puede ser negativo.'
  if (min !== null && max !== null && !e.min_price && !e.max_price && min > max) {
    e.max_price = 'El máximo no puede ser menor que el mínimo.'
  }
  if (f.date_from && f.date_to && f.date_from > f.date_to) {
    e.date_to = 'La fecha "hasta" no puede ser anterior a "desde".'
  }
  return e
}

export function hasActiveFilters(f: Filters): boolean {
  return (Object.keys(DEFAULT_FILTERS) as (keyof Filters)[]).some((k) => {
    const v = f[k]
    return Array.isArray(v) ? v.length > 0 : v !== DEFAULT_FILTERS[k]
  })
}

export interface AlertDraft {
  operation: 'sale' | 'rent'
  property_types: string[]
  departments: string[]
  localities: string[]
  bedrooms_min: number | null
  price_min_usd: number | null
  price_max_usd: number | null
  min_discount: number | null
  min_level: string | null
}

/** The panel's filters as an email alert would store them, or why it could not. */
export function alertDraft(f: Filters, operation: 'sale' | 'rent'): AlertDraft | { error: string } {
  const num = (v: string) => (v.trim() === '' ? null : Number(v))
  const desc = num(f.min_discount)
  if (desc !== null && (Number.isNaN(desc) || desc < 0 || desc > 100)) {
    return { error: 'Para una alerta, el descuento mínimo tiene que estar entre 0 y 100.' }
  }
  const bedrooms = num(f.bedrooms_min)
  const min = num(f.min_price)
  const max = num(f.max_price)
  if ([bedrooms, min, max].some((n) => n !== null && (Number.isNaN(n) || n < 0))) {
    return { error: 'Revisá los filtros marcados en rojo antes de guardar la alerta.' }
  }
  if (min !== null && max !== null && min > max) return { error: 'El precio mínimo no puede ser mayor que el máximo.' }
  return {
    operation,
    property_types: f.type ? [propTypeLabel(f.type)] : [],
    departments: f.department,
    localities: f.locality,
    bedrooms_min: bedrooms,
    price_min_usd: min,
    price_max_usd: max,
    min_discount: desc,
    min_level: f.min_level || null,
  }
}

const LEVEL_LABEL: Record<string, string> = { excelente: 'excelente', alto: 'alto o más', medio: 'medio o más', bajo: 'bajo o más' }

export function describeAlert(a: AlertDraft): string {
  const zones = a.localities.length ? a.localities : a.departments
  return [
    a.operation === 'rent' ? 'Alquiler' : 'Venta',
    a.property_types.join(', ') || null,
    zones.join(', ') || null,
    a.bedrooms_min != null ? `${a.bedrooms_min}+ dorm.` : null,
    a.price_min_usd != null && a.price_max_usd != null
      ? `${money(a.price_min_usd, 'USD')} – ${money(a.price_max_usd, 'USD')}`
      : a.price_max_usd != null
        ? `hasta ${money(a.price_max_usd, 'USD')}`
        : a.price_min_usd != null
          ? `desde ${money(a.price_min_usd, 'USD')}`
          : null,
    a.min_discount != null ? `desc. ≥ ${a.min_discount}%` : null,
    a.min_level ? `nivel ${LEVEL_LABEL[a.min_level] ?? a.min_level}` : null,
  ]
    .filter(Boolean)
    .join(' · ')
}

const list = (xs: string[]) => (xs.length <= 1 ? xs.join('') : `${xs.slice(0, -1).join(', ')} y ${xs[xs.length - 1]}`)

/** The banner of a restricted account, so few results do not read as a broken scanner. */
export function describeScope(scope: MarketScope): string {
  const parts: string[] = []
  if (scope.property_types.length) parts.push(list(scope.property_types.map((t) => t.toLowerCase())))
  const zones = scope.localities.length ? scope.localities : scope.departments
  if (zones.length) parts.push(`en ${list(zones)}`)
  if (scope.bedrooms_min != null) parts.push(`de ${scope.bedrooms_min}+ dormitorios`)
  if (scope.price_min_usd != null && scope.price_max_usd != null) {
    parts.push(`entre ${money(scope.price_min_usd, 'USD')} y ${money(scope.price_max_usd, 'USD')}`)
  } else if (scope.price_max_usd != null) {
    parts.push(`de hasta ${money(scope.price_max_usd, 'USD')}`)
  } else if (scope.price_min_usd != null) {
    parts.push(`desde ${money(scope.price_min_usd, 'USD')}`)
  }
  return `Tu cuenta está configurada para ver ${parts.length ? parts.join(' ') : 'las oportunidades'}.`
}
