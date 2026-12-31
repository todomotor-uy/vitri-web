/**
 * The data of /oportunidades, server side only. GET only: nothing here writes.
 *
 * The signed-in views use vitri-api's /api/kasat/market/* when it answers and the
 * bundled snapshots when it does not, and every result says which one it was.
 * The public teaser has no stand-in: when the API fails it is the last good
 * answer or nothing, never an empty list.
 */
import sampleTeaser from './fixtures/public_opportunities_sample.json'
import { httpUrl } from './format'
import { forget, recall, remember } from './lastGood'
import { configuredPreviewToken, PREVIEW_HEADER } from './previewAuth'
import { kasatFetch } from './request'
import { snapshotDepartments, snapshotList, snapshotLocalities } from './snapshot'
import type {
  MarketList,
  MarketScope,
  MarketView,
  PublicOpportunities,
  PublicOpportunity,
  Sourced,
} from './types'

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8080'
const MAX_TEASER_ITEMS = 4

/**
 * The answer to a GET, or null when there was none. Market reads carry the
 * preview token and are never cached; the public teaser goes without it.
 */
async function apiGet(path: string): Promise<{ status: number; ok: boolean; body: unknown } | null> {
  const token = path.startsWith('/market/') ? configuredPreviewToken() : ''
  try {
    const res = await kasatFetch(`${API_URL}/api/kasat${path}`, {
      headers: { 'X-Tenant': 'kasat-uy', ...(token && { [PREVIEW_HEADER]: token }) },
      // A redirect would take the token along to wherever it points.
      ...(token && { redirect: 'error' as const }),
      cache: 'no-store',
    })
    return { status: res.status, ok: res.ok, body: res.ok ? await res.json() : null }
  } catch {
    return null
  }
}

/**
 * The legal whitelist, enforced here: the 12 keys are picked one by one, so an
 * unexpected payload cannot put a photo, title or address on the public view.
 */
export function toPublicOpportunity(raw: PublicOpportunity): PublicOpportunity {
  return {
    operation: raw.operation,
    property_type: raw.property_type,
    zone: raw.zone,
    department: raw.department,
    area_covered_m2: raw.area_covered_m2,
    bedrooms: raw.bedrooms,
    currency: raw.currency,
    asking_price: raw.asking_price,
    estimated_price: raw.estimated_price,
    discount_pct: raw.discount_pct,
    level: raw.level,
    url: httpUrl(raw.url),
  }
}

export function toPublicOpportunities(body: unknown): PublicOpportunities | null {
  const b = body as { as_of?: unknown; items?: unknown } | null
  if (!b || !Array.isArray(b.items)) return null
  return {
    as_of: typeof b.as_of === 'string' ? b.as_of : null,
    items: (b.items as PublicOpportunity[]).slice(0, MAX_TEASER_ITEMS).map(toPublicOpportunity),
  }
}

/**
 * The live public teaser, or null when the API fails and there is no recent
 * answer to show. An empty list is an answer, and replaces the one before.
 */
export async function getPublicTeaser(): Promise<Sourced<PublicOpportunities> | null> {
  const path = '/public/opportunities'
  const res = await apiGet(path)
  let data: PublicOpportunities | null = null
  try {
    data = toPublicOpportunities(res?.body)
  } catch {
    // An item that is not an object: as unusable as no answer.
  }
  if (data) {
    remember(path, data)
    return { source: 'api', data }
  }
  // The module is switched off: what it published before is not to be shown.
  if (res?.status === 404) forget(path)
  const previous = recall<PublicOpportunities>(path)
  return previous && { source: 'api', data: previous.data }
}

/** The QA sample: always the bundled file, it is not a live response. */
export function getSampleTeaser(): Sourced<PublicOpportunities> {
  return { source: 'fixture', data: toPublicOpportunities(sampleTeaser)! }
}

function query(params: URLSearchParams, view: MarketView): string {
  const q = new URLSearchParams(params)
  // The API's preview selector. It is not authentication (see vitri-api).
  q.set('view', view)
  return `?${q}`
}

export async function getMarketList(params: URLSearchParams, view: MarketView): Promise<Sourced<MarketList>> {
  const res = await apiGet(`/market/opportunities${query(params, view)}`)
  const data = res?.body as MarketList | undefined
  return data && Array.isArray(data.items)
    ? { source: 'api', data }
    : { source: 'fixture', data: snapshotList(params, view) }
}

async function getStrings(path: string, fallback: () => string[]): Promise<Sourced<string[]>> {
  const res = await apiGet(path)
  return res && Array.isArray(res.body)
    ? { source: 'api', data: res.body as string[] }
    : { source: 'fixture', data: fallback() }
}

export function getDepartments(params: URLSearchParams): Promise<Sourced<string[]>> {
  return getStrings(`/market/opportunities/departments${query(params, 'admin')}`, () => snapshotDepartments(params))
}

export function getLocalities(params: URLSearchParams): Promise<Sourced<string[]>> {
  return getStrings(`/market/opportunities/localities${query(params, 'admin')}`, () => snapshotLocalities(params))
}

/** The signed-in user's restrictions; null (none) in the preview. */
export async function getScope(): Promise<Sourced<MarketScope | null>> {
  const res = await apiGet(`/market/opportunities/scope${query(new URLSearchParams(), 'admin')}`)
  return res?.ok
    ? { source: 'api', data: (res.body as MarketScope | null) ?? null }
    : { source: 'fixture', data: null }
}
