/** Kasat's properties and storefronts: native vitri-api classifieds and dealerships. */
import { fetchListingAttributeDefinitions, type ListingAttributeDefinition } from '@/lib/listing-attributes'
import { isExpired, type Classified, type Dealership } from '@/types/classified'
import { kasatGet } from './api'
import { money } from './format'
import { integer } from './numbers'
import { KASAT_API_DEADLINE_MS } from './request'

export type Property = Classified & { slug?: string }

export type Storefront = Dealership & { contactEmail?: string | null; facebookUrl?: string | null }

export interface PropertyPage {
  data: Property[]
  meta: { total: number; page: number; lastPage: number }
}

export const PROPERTIES_PER_PAGE = 24
export const PROPERTY_SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/
export const validSlug = (slug: string, max = 200) => slug.length <= max && PROPERTY_SLUG.test(slug)

const isPublic = (p: Property) => p.status === 'active' && !isExpired(p)

function parsePage(body: unknown): PropertyPage | null {
  const b = body as PropertyPage | null
  if (!b || !Array.isArray(b.data)) return null
  return {
    data: b.data.filter((p) => !!p.slug && validSlug(p.slug) && isPublic(p)),
    meta: { total: b.meta?.total ?? b.data.length, page: b.meta?.page ?? 1, lastPage: b.meta?.lastPage ?? 1 },
  }
}

export function getProperties({
  page = 1,
  dealership,
  attributes,
}: {
  page?: number
  dealership?: string
  attributes?: Record<string, string>
} = {}) {
  const q = new URLSearchParams({ page: String(page), limit: String(PROPERTIES_PER_PAGE), ...attributes })
  if (dealership) q.set('dealership', dealership)
  return kasatGet(`/api/classifieds?${q}`, { revalidate: 60, parse: parsePage })
}

/** Paused, sold and expired listings are not public on Kasat. */
export async function getProperty(slug: string) {
  const result = await kasatGet(`/api/classifieds/by-slug/${slug}`, {
    revalidate: 60,
    parse: (body) => (typeof (body as Property | null)?.title === 'string' ? (body as Property) : null),
  })
  return result.kind === 'ok' && !isPublic(result.data) ? ({ kind: 'not_found' } as const) : result
}

export function getStorefront(slug: string) {
  return kasatGet(`/api/dealerships/${slug}`, {
    revalidate: 300,
    parse: (body) => (typeof (body as Storefront | null)?.name === 'string' ? (body as Storefront) : null),
  })
}

export async function getAttributeDefinitions(): Promise<ListingAttributeDefinition[]> {
  try {
    return await fetchListingAttributeDefinitions(undefined, AbortSignal.timeout(KASAT_API_DEADLINE_MS))
  } catch {
    return []
  }
}

// ---------------------------------------------------------------- operation

export type Operation = 'sale' | 'rent'

const OPERATION_WORDS: Record<Operation, RegExp> = { sale: /^(sale|venta)$/i, rent: /^(rent|alquiler)$/i }

export const parseOperation = (value: unknown): Operation | undefined =>
  value === 'sale' || value === 'rent' ? value : undefined

/** The attr_* filter of an operation, or null when the site's attributes cannot express it. */
export function operationFilter(
  defs: ListingAttributeDefinition[],
  operation: Operation,
): Record<string, string> | null {
  const def = defs.find((d) => d.key === 'operation' && d.filterable)
  const option = def?.options?.find((o) => [o.value, o.label].some((v) => OPERATION_WORDS[operation].test(v)))
  return option ? { attr_operation: option.value } : null
}

export const operationOf = (p: Property): Operation | undefined => {
  const value = String(p.attributes?.operation ?? '')
  return OPERATION_WORDS.rent.test(value) ? 'rent' : OPERATION_WORDS.sale.test(value) ? 'sale' : undefined
}

export function priceLabel(p: Property): string {
  if (p.priceOnRequest) return 'Precio a consultar'
  return `${money(p.price, p.currency)}${operationOf(p) === 'rent' ? ' /mes' : ''}`
}

// ---------------------------------------------------------------- attributes

/** Used when the definitions cannot be read. */
export const ATTRIBUTE_LABELS: Record<string, string> = {
  operation: 'Operación', property_type: 'Tipo', rent_period: 'Período de alquiler',
  area_total_m2: 'Superficie total', area_covered_m2: 'Superficie edificada', area_hectareas: 'Hectáreas',
  rooms: 'Ambientes', bedrooms: 'Dormitorios', bathrooms: 'Baños', garages: 'Cocheras',
  year_built: 'Año de construcción', reserved: 'Reservada', rented: 'Alquilada', sourced_by: 'Origen',
  frente_fondo: 'Frente y fondo', estado: 'Estado', gastos_comunes: 'Gastos comunes',
  vivienda_promovida: 'Vivienda promovida', es_cooperativa: 'Cooperativa', piscina: 'Piscina',
  estufa: 'Estufa', aire_acondicionado: 'Aire acondicionado', terraza: 'Terraza', amoblado: 'Amoblado',
  balcon: 'Balcón', seguridad: 'Seguridad', patio: 'Patio', vista_mar: 'Vista al mar', otros: 'Otros',
  floor: 'Piso', portero_horas: 'Portero (horas)', portero_digital: 'Portero digital',
  espacio_parrillero_eventos: 'Espacio parrillero o de eventos', ascensor: 'Ascensor', gimnasio: 'Gimnasio',
  sum: 'Salón de usos múltiples', propiedad_horizontal: 'Propiedad horizontal', barrio_privado: 'Barrio privado',
  parrillero: 'Parrillero', jardin: 'Jardín',
}

/** Never shown (internal), and those the price or the specs row already show. */
const NOT_FEATURES = new Set([
  'sourced_by', 'operation', 'property_type', 'rent_period', 'area_total_m2', 'area_covered_m2',
  'area_hectareas', 'bedrooms', 'bathrooms', 'garages', 'year_built',
])

const humanize = (value: string) => {
  const text = value.replace(/[_-]+/g, ' ').trim()
  return text.charAt(0).toLocaleUpperCase('es') + text.slice(1)
}

function valueLabel(def: ListingAttributeDefinition | undefined, value: unknown): string {
  if (typeof value === 'number') return `${integer(value)}${def?.unit ? ` ${def.unit}` : ''}`
  const one = (v: unknown) => def?.options?.find((o) => o.value === v)?.label ?? (def?.type === 'text' ? String(v) : humanize(String(v)))
  return Array.isArray(value) ? value.map(one).join(', ') : one(value)
}

export function featureBadges(defs: ListingAttributeDefinition[], attributes?: Record<string, unknown> | null): string[] {
  return Object.entries(attributes ?? {}).flatMap(([key, value]) => {
    if (NOT_FEATURES.has(key) || !Object.hasOwn(ATTRIBUTE_LABELS, key)) return []
    if (value == null || value === '' || value === false || (Array.isArray(value) && !value.length)) return []
    const def = defs.find((d) => d.key === key)
    const label = def?.label ?? ATTRIBUTE_LABELS[key]
    return [value === true ? label : `${label}: ${valueLabel(def, value)}`]
  })
}

const positive = (value: unknown): value is number => typeof value === 'number' && value > 0

export function propertyType(defs: ListingAttributeDefinition[], p: Property): string {
  const value = p.attributes?.property_type
  return typeof value === 'string' && value ? valueLabel(defs.find((d) => d.key === 'property_type'), value) : ''
}

/** The short facts of a listing, for cards, the detail row and the meta description. */
export function specs(defs: ListingAttributeDefinition[], p: Property, now = new Date()): string[] {
  const a = p.attributes ?? {}
  const out: string[] = []
  const type = propertyType(defs, p)
  if (type) out.push(type)
  const place = [p.city, p.department].filter(Boolean)
  if (place.length) out.push([...new Set(place)].join(', '))
  if (typeof a.bedrooms === 'number') out.push(a.bedrooms === 0 ? 'Monoambiente' : `${a.bedrooms} dorm.`)
  if (positive(a.bathrooms)) out.push(`${a.bathrooms} ${a.bathrooms === 1 ? 'baño' : 'baños'}`)
  const area = positive(a.area_covered_m2) ? a.area_covered_m2 : a.area_total_m2
  if (positive(area)) out.push(`${integer(area)} m²`)
  if (positive(a.area_hectareas)) out.push(`${a.area_hectareas} ha`)
  if (positive(a.garages)) out.push(`${a.garages} ${a.garages === 1 ? 'cochera' : 'cocheras'}`)
  if (positive(a.year_built)) {
    out.push(`Año ${a.year_built}`)
    if (now.getFullYear() - a.year_built <= 2) out.push('Nuevo')
  }
  return out
}

export function instagramUrl(value: string | null | undefined): string | null {
  const v = value?.trim()
  if (!v) return null
  if (/^https?:\/\//i.test(v)) return v
  const handle = v.replace(/^@/, '')
  return /^[A-Za-z0-9._]{1,30}$/.test(handle) ? `https://www.instagram.com/${handle}` : null
}
