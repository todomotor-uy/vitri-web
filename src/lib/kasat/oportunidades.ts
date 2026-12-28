/**
 * The data of /oportunidades, server side only: vitri-api's /api/kasat/* when it
 * answers, the bundled snapshots when it does not (no tenant row, module off,
 * 5xx, timeout). Every result says which one it was. GET only: nothing here
 * writes.
 *
 * Today prod answers 400 "Unknown tenant: kasat-uy", so the preview runs on the
 * snapshots.
 */
import emptyTeaser from './fixtures/public_opportunities_empty.json'
import sampleTeaser from './fixtures/public_opportunities_sample.json'
import { httpUrl } from './format'
import { configuredPreviewToken, PREVIEW_HEADER } from './previewAuth'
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
export const API_TIMEOUT_MS = 2500
const MAX_TEASER_ITEMS = 4

/**
 * The body of a GET, or null when the API cannot be used. Market reads carry the
 * preview token; the public teaser goes without it.
 */
async function apiGet(path: string): Promise<{ body: unknown } | null> {
  const token = path.startsWith('/market/') ? configuredPreviewToken() : ''
  try {
    const res = await fetch(`${API_URL}/api/kasat${path}`, {
      headers: { 'X-Tenant': 'kasat-uy', ...(token && { [PREVIEW_HEADER]: token }) },
      // A redirect would take the token along to wherever it points.
      ...(token && { redirect: 'error' as const }),
      cache: 'no-store',
      signal: AbortSignal.timeout(API_TIMEOUT_MS),
    })
    return res.ok ? { body: await res.json() } : null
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

/** The live public teaser: empty today, and never filled in by the preview. */
export async function getPublicTeaser(): Promise<Sourced<PublicOpportunities>> {
  const res = await apiGet('/public/opportunities')
  const data = res && toPublicOpportunities(res.body)
  return data ? { source: 'api', data } : { source: 'fixture', data: toPublicOpportunities(emptyTeaser)! }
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
  return res
    ? { source: 'api', data: (res.body as MarketScope | null) ?? null }
    : { source: 'fixture', data: null }
}
