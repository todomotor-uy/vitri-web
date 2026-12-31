/** The barrio pages' data (GET /api/kasat/public/barrios). */
import { kasatGet } from './api'

export const BARRIO_PAGE_SLUGS = [
  'cordon', 'la-blanqueada', 'pocitos', 'centro', 'parque-batlle', 'tres-cruces',
  'carrasco', 'buceo', 'barrio-sur', 'punta-carretas', 'palermo', 'malvin',
]

export interface HubItem {
  name: string
  slug: string
  count: number
  avg_m2: number | null
}

export interface BarrioHub {
  as_of: string | null
  items: HubItem[]
}

export interface BarrioListing {
  operation: string
  property_type: string | null
  zone: string | null
  department: string | null
  area_covered_m2: number | null
  bedrooms: number | null
  currency: string
  asking_price: number
  estimated_price: number | null
  discount_pct: number | null
  url: string | null
}

export interface BarrioDetail {
  slug: string
  name: string
  as_of: string | null
  status: 'served' | 'redirect_to_hub' | 'not_found'
  indexable: boolean
  counts: { sale: number; rent: number; total: number }
  stats_sale_m2: { ask_avg: number | null; ask_median: number | null; est_avg: number | null }
  zone_price: { apartment: number | null } | null
  history_weekly: { week: string; ask_median_m2: number; n: number }[]
  listings: BarrioListing[]
  own: { path: string; title: string; operation: string; price: number | null; currency: string }[]
  teaser: BarrioListing[]
}

const array = <T>(value: unknown): T[] => (Array.isArray(value) ? (value as T[]) : [])

function parseHub(body: unknown): BarrioHub | null {
  const b = body as BarrioHub | null
  if (!b || !Array.isArray(b.items)) return null
  return { as_of: b.as_of ?? null, items: b.items.filter((i) => BARRIO_PAGE_SLUGS.includes(i.slug)) }
}

function parseDetail(body: unknown): BarrioDetail | null {
  const b = body as BarrioDetail | null
  if (!b || typeof b.name !== 'string' || !['served', 'redirect_to_hub', 'not_found'].includes(b.status)) return null
  return {
    ...b,
    counts: b.counts ?? { sale: 0, rent: 0, total: 0 },
    stats_sale_m2: b.stats_sale_m2 ?? { ask_avg: null, ask_median: null, est_avg: null },
    history_weekly: array(b.history_weekly),
    listings: array(b.listings),
    own: array(b.own),
    teaser: array(b.teaser),
  }
}

export const getBarrioHub = () =>
  kasatGet('/api/kasat/public/barrios', { revalidate: 900, parse: parseHub, lastGood: true })

/** `slug` must be one of BARRIO_PAGE_SLUGS. */
export const getBarrio = (slug: string) =>
  kasatGet(`/api/kasat/public/barrios/${slug}`, { revalidate: 900, parse: parseDetail, lastGood: true })
